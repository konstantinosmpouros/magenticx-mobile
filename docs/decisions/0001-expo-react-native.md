# 1. Expo and React Native

**Date:** 2026-12-22 · **Status:** accepted

## Context

The app must have its own design and feel like a phone app, without rewriting about 190,000 lines of platform UI code. It is developed on Windows, without a Mac.

## Options

| | Capacitor (the web app in a shell) | **Expo / React Native** | Swift + Kotlin |
| --- | --- | --- | --- |
| Shares the logic | Yes | Yes | No |
| Own look, native feel | Hard: still a web page | Yes | Best |
| Code to write | Least | Screens only | Everything, twice |
| iPhone builds without a Mac | Through a cloud service | Through Expo's cloud | No |
| Same language as the platform | Yes | Yes | No |

## Decision

Expo. Measured on the platform's code, about 60,000 lines are TypeScript with no browser dependency, and the part a chat app needs (events, timeline, approvals, contracts) runs on the phone unchanged. Capacitor's real advantage is reusing the **screens**, which is exactly what we do not want.

## Consequences

- Every screen is written for this app. Rich content (charts, diagrams, formulas, documents) needs a phone version or opens in a web view.
- Web components of the platform cannot be reused. The pet needs a native drawing.
- Expo releases often: plan for one upgrade every few months.
- A desktop app is a separate decision. It can still wrap the web platform.
