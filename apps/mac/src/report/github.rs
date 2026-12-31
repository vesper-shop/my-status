use protocol::{CalendarDate, ContributionDay};
use serde::Deserialize;

use super::programs::Programs;
use crate::Result;

const QUERY: &str = "query=query { viewer { contributionsCollection { contributionCalendar {
    weeks { contributionDays { date contributionCount } } } } } }";
const DAYS: &str = "[.data.viewer.contributionsCollection.contributionCalendar.weeks[].contributionDays[]]";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Day {
    date: CalendarDate,
    contribution_count: u32,
}

pub fn contributions(programs: &Programs) -> Result<Vec<ContributionDay>> {
    let output = programs.command("gh").args(["api", "graphql", "-f", QUERY, "--jq", DAYS]).output()?;
    if !output.status.success() {
        return Err("gh could not read the contributions".into());
    }
    let days: Vec<Day> = serde_json::from_slice(&output.stdout)?;
    Ok(days
        .into_iter()
        .map(|Day { date, contribution_count: count }| ContributionDay { date, count })
        .collect())
}
