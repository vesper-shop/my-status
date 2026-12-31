import type { HealthRecord } from "my-status-ui";

export type Method = "GET" | "PUT" | "POST" | "DELETE";

export type Access = "owner" | "visitor";

export type PanelName = "calendar" | "receipt" | "library";

export type Theme = "light" | "dark";

export type NeverShown = "place" | "titles" | "sites" | "health" | "amounts";

export type Page = { file: string; path: string; title: string; description: string; indexed: boolean };

export type MeasureName =
	| "steps"
	| "walkingDistance"
	| "cyclingDistance"
	| "flights"
	| "activeEnergy"
	| "restingEnergy"
	| "exercise"
	| "standMinutes"
	| "standHours"
	| "daylight"
	| "effort"
	| "heartRate"
	| "restingHeartRate"
	| "walkingHeartRate"
	| "heartRateVariability"
	| "vo2Max"
	| "oxygen"
	| "asleep"
	| "core"
	| "deep"
	| "rem"
	| "awake"
	| "respiratoryRate"
	| "breathingDisturbances"
	| "wristTemperature"
	| "walkingSpeed"
	| "stepLength"
	| "doubleSupport"
	| "asymmetry"
	| "steadiness"
	| "stairsUp"
	| "stairsDown"
	| "sixMinuteWalk"
	| "walkingWorkout"
	| "cyclingWorkout"
	| "runningWorkout"
	| "workoutEffort"
	| "environmentSound"
	| "headphoneSound"
	| "soundReduction"
	| "weight";

export type MeasureGroupName = "activity" | "heart" | "sleep" | "walking" | "workouts" | "sound" | "body";

export type Measure = {
	name: MeasureName;
	read: (record: HealthRecord) => number | null;
	label: (value: number) => string;
};

export type MeasureGroup = { name: MeasureGroupName; measures: Measure[] };
