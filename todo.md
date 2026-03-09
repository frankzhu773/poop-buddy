# Poop Buddy - Project TODO

## Core Features
- [x] Database schema for check-ins (poop events + water events)
- [x] Server-side DB helpers for CRUD operations
- [x] tRPC routers for poop check-in, water tracking, activity feed, stats
- [x] User authentication with Manus OAuth (built-in)

## Frontend - UI & Pages
- [x] Design theme: elegant + playful color palette, fonts, CSS variables
- [x] Main dashboard page with check-in buttons
- [x] Poop check-in button with one-tap logging
- [x] Water drinking tracker with glass counter
- [x] Real-time activity feed showing both friends' events
- [x] Daily and weekly statistics view
- [x] Water drinking leaderboard / competition
- [x] Cute emoji-based UI throughout

## UX & Polish
- [x] Playful animations on check-in (confetti, bounce, etc.)
- [x] Instant feedback on check-in actions
- [x] Responsive design for mobile and desktop
- [x] PWA manifest for installability
- [x] Works on Android, iOS, and web browsers

## Testing
- [x] Vitest tests for server-side routers (16 tests passing)

## Bug Fixes
- [x] Fix leaderboard SQL ORDER BY alias issue

## New Features
- [x] GitHub-style water drinking heatmap (darker blue = more glasses per day)
- [x] Server endpoint for daily water aggregation per user
- [x] Heatmap component with tooltip showing date and glass count
- [x] Make heatmap fill full card width instead of only half
