use device::Server;
use protocol::{Sky, Status, Weather, WeatherHour};
use serde::Deserialize;
use ureq::Agent;

use crate::Result;

const FORECAST: &str = "https://api.open-meteo.com/v1/forecast";
const HOURS: usize = 6;

#[derive(Deserialize)]
struct Forecast {
    current: Current,
    hourly: Hourly,
    daily: Daily,
}

#[derive(Deserialize)]
struct Current {
    time: i64,
    temperature_2m: f64,
    apparent_temperature: f64,
    relative_humidity_2m: f64,
    wind_speed_10m: f64,
    weather_code: u8,
    is_day: u8,
}

#[derive(Deserialize)]
struct Hourly {
    time: Vec<i64>,
    temperature_2m: Vec<f64>,
    weather_code: Vec<u8>,
    is_day: Vec<u8>,
}

#[derive(Deserialize)]
struct Daily {
    temperature_2m_min: [f64; 1],
    temperature_2m_max: [f64; 1],
}

/// Around the place on the page, so the forecast service learns no more than a visitor.
pub fn around(server: &Server, agent: &Agent) -> Result<Option<Weather>> {
    let status: Status = serde_json::from_str(&server.read("/api/status")?)?;
    let Some(place) = status.place else { return Ok(None) };
    let request = agent
        .get(FORECAST)
        .query("latitude", place.latitude.to_string())
        .query("longitude", place.longitude.to_string())
        .query(
            "current",
            "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
        )
        .query("hourly", "temperature_2m,weather_code,is_day")
        .query("daily", "temperature_2m_min,temperature_2m_max")
        .query("forecast_days", "1")
        .query("forecast_hours", "12")
        .query("timezone", "auto")
        .query("timeformat", "unixtime");
    let Forecast { current, hourly, daily } = request.call()?.body_mut().read_json()?;
    let Hourly { time, temperature_2m, weather_code, is_day } = hourly;
    let hours = time.into_iter().zip(temperature_2m).zip(weather_code.into_iter().zip(is_day));
    let ([lowest], [highest]) = (daily.temperature_2m_min, daily.temperature_2m_max);
    Ok(Some(Weather {
        temperature: current.temperature_2m,
        feels_like: current.apparent_temperature,
        lowest,
        highest,
        humidity: current.relative_humidity_2m,
        wind_speed: current.wind_speed_10m,
        sky: sky(current.weather_code, current.is_day),
        hours: hours
            .filter(|((time, _), _)| *time > current.time)
            .take(HOURS)
            .map(|((time, temperature), (code, is_day))| WeatherHour {
                start: time * 1000,
                temperature,
                sky: sky(code, is_day),
            })
            .collect(),
    }))
}

// Codes of the World Meteorological Organization, as Open-Meteo groups them.
fn sky(code: u8, is_day: u8) -> Sky {
    match code {
        0 | 1 if is_day == 1 => Sky::Sun,
        0 | 1 => Sky::Moon,
        2 | 3 => Sky::Cloud,
        45 | 48 => Sky::Fog,
        71..=77 | 85 | 86 => Sky::Snow,
        95..=99 => Sky::Thunder,
        _ => Sky::Rain,
    }
}
