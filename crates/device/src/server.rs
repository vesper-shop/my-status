use std::fmt;
use std::time::Duration;

use protocol::{
    DeviceSignIn, HealthRecords, HeartRate, Place, PresenceClearRequest, PresenceRequest, Report,
};
use serde::Serialize;
use ureq::{
    Agent, Body,
    http::{Response, Uri},
};

use crate::PresenceServer;

const TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SendError {
    InsecureAddress,
    SignedOut,
    NotOwner,
    Refused(u16),
    Unreachable,
}

impl fmt::Display for SendError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InsecureAddress => formatter.write_str("The address of the status page is not secure"),
            Self::SignedOut => formatter.write_str("Not signed in"),
            Self::NotOwner => formatter.write_str("This account does not own the status page"),
            Self::Refused(status) => write!(formatter, "The status page answered {status}"),
            Self::Unreachable => formatter.write_str("Cannot reach the status page"),
        }
    }
}

impl std::error::Error for SendError {}

pub struct Server {
    agent: Agent,
    origin: String,
    authorization: String,
}

impl Server {
    pub fn new(origin: &str, session: &str) -> Result<Self, SendError> {
        Ok(Self {
            agent: agent(origin)?,
            origin: origin.to_owned(),
            authorization: format!("Bearer {session}"),
        })
    }

    pub fn put_health_records(&self, records: &HealthRecords) -> Result<(), SendError> {
        self.send("PUT", "/api/health/records", records)
    }

    pub fn put_heart_rate(&self, day: &HeartRate) -> Result<(), SendError> {
        self.send("PUT", "/api/health/heart-rate", day)
    }

    pub fn put_place(&self, place: Option<Place>) -> Result<(), SendError> {
        self.send("PUT", "/api/place", &place)
    }

    pub fn put_report(&self, report: &Report) -> Result<(), SendError> {
        self.send("PUT", "/api/report", report)
    }

    /// The answer of an API route, as JSON.
    pub fn read(&self, path: &str) -> Result<String, SendError> {
        let request = self.agent.get(format!("{}{path}", self.origin));
        let answer = accepted(request.header("authorization", &self.authorization).call());
        answer?.body_mut().read_to_string().map_err(|_| SendError::Unreachable)
    }

    /// Replaces what an API route holds with `body`, which is JSON.
    pub fn write(&self, path: &str, body: &str) -> Result<(), SendError> {
        let request = self.agent.put(format!("{}{path}", self.origin)).content_type("application/json");
        accepted(request.header("authorization", &self.authorization).send(body)).map(drop)
    }

    fn send(&self, method: &str, path: &str, body: &impl Serialize) -> Result<(), SendError> {
        let url = format!("{}{path}", self.origin);
        let request = if method == "PUT" { self.agent.put(url) } else { self.agent.post(url) };
        accepted(request.header("authorization", &self.authorization).send_json(body)).map(drop)
    }
}

pub fn open_session(origin: &str, sign_in: &DeviceSignIn) -> Result<String, SendError> {
    let answer = agent(origin)?.post(format!("{origin}/auth/device")).send_json(sign_in);
    accepted(answer)?.body_mut().read_json().map_err(|_| SendError::Unreachable)
}

// The session would be readable on the way over plain HTTP, except on this machine.
fn agent(origin: &str) -> Result<Agent, SendError> {
    let uri: Uri = origin.parse().map_err(|_| SendError::InsecureAddress)?;
    if uri.scheme_str() != Some("https") && uri.host() != Some("127.0.0.1") {
        return Err(SendError::InsecureAddress);
    }
    Ok(Agent::config_builder()
        .timeout_global(Some(TIMEOUT))
        .max_redirects(0)
        .http_status_as_error(false)
        .user_agent("my-status")
        .build()
        .into())
}

fn accepted(answer: Result<Response<Body>, ureq::Error>) -> Result<Response<Body>, SendError> {
    let response = answer.map_err(|_| SendError::Unreachable)?;
    match response.status().as_u16() {
        200..=299 => Ok(response),
        401 => Err(SendError::SignedOut),
        403 => Err(SendError::NotOwner),
        status => Err(SendError::Refused(status)),
    }
}

impl PresenceServer for Server {
    fn put(&self, request: &PresenceRequest) -> Result<(), SendError> {
        self.send("PUT", "/api/presence", request)
    }

    fn clear(&self, request: &PresenceClearRequest) -> Result<(), SendError> {
        self.send("POST", "/api/presence/clear", request)
    }
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::thread;

    use protocol::{ClearReason, PresenceClearData, PresenceMeta};

    use super::*;

    fn serve<T>(answer: &'static str, send: impl FnOnce(&str) -> T) -> (T, String) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let origin = format!("http://{}", listener.local_addr().unwrap());
        let request = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buffer = [0; 4096];
            let mut request = String::new();
            while !request.ends_with('}') {
                let read = stream.read(&mut buffer).unwrap();
                request.push_str(std::str::from_utf8(&buffer[..read]).unwrap());
            }
            write!(stream, "HTTP/1.1 {answer}").unwrap();
            request
        });
        (send(&origin), request.join().unwrap())
    }

    fn answer(answer: &'static str) -> (Result<(), SendError>, String) {
        let clear = PresenceClearRequest {
            meta: PresenceMeta { sequence: 7 },
            data: PresenceClearData { reason: ClearReason::Sleep },
        };
        serve(answer, |origin| Server::new(origin, "secret").unwrap().clear(&clear))
    }

    #[test]
    fn request() {
        let (sent, request) = answer("200 OK\r\ncontent-length: 0\r\n\r\n");
        assert_eq!(sent, Ok(()));
        assert!(request.starts_with("POST /api/presence/clear HTTP/1.1"));
        assert!(request.contains("authorization: Bearer secret"));
        let body = request.split_once("\r\n\r\n").unwrap().1;
        let body: PresenceClearRequest = serde_json::from_str(body).unwrap();
        assert_eq!((body.meta.sequence, body.data.reason), (7, ClearReason::Sleep));
    }

    #[test]
    fn answers() {
        for (status, error) in [
            ("401 Unauthorized\r\ncontent-length: 0\r\n\r\n", SendError::SignedOut),
            ("403 Forbidden\r\ncontent-length: 0\r\n\r\n", SendError::NotOwner),
            ("409 Conflict\r\ncontent-length: 0\r\n\r\n", SendError::Refused(409)),
            (
                "302 Found\r\nlocation: https://example.com\r\ncontent-length: 0\r\n\r\n",
                SendError::Refused(302),
            ),
        ] {
            assert_eq!(answer(status).0, Err(error));
        }
    }

    #[test]
    fn json() {
        let (sent, request) = serve("204 No Content\r\n\r\n", |origin| {
            Server::new(origin, "secret").unwrap().write("/api/notice", r#"{"text":"Out"}"#)
        });
        assert_eq!(sent, Ok(()));
        assert!(request.starts_with("PUT /api/notice HTTP/1.1"));
        assert!(request.contains("authorization: Bearer secret"));
        assert!(request.ends_with(r#"{"text":"Out"}"#));
    }

    #[test]
    fn sessions() {
        let sign_in = DeviceSignIn {
            code: "c".into(),
            verifier: "v".into(),
            redirect_uri: "my-status://signed-in".into(),
        };
        let answer = "200 OK\r\ncontent-type: application/json\r\ncontent-length: 9\r\n\r\n\"session\"";
        let (session, request) = serve(answer, |origin| open_session(origin, &sign_in));
        assert_eq!(session, Ok("session".into()));
        assert!(request.starts_with("POST /auth/device HTTP/1.1"));
        let body = request.split_once("\r\n\r\n").unwrap().1;
        assert_eq!(serde_json::from_str::<DeviceSignIn>(body).unwrap(), sign_in);
    }

    #[test]
    fn addresses() {
        for origin in ["http://example.com", "http://127.0.0.1.example.com", "example.com", "ftp://a.b"] {
            assert!(matches!(Server::new(origin, "k"), Err(SendError::InsecureAddress)), "{origin}");
        }
        assert!(Server::new("https://example.com", "k").is_ok());
    }
}
