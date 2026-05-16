# Account Data Notes

This directory does not store live account files.

The app keeps local account and practice data in the browser through the unified store managed by:

- `E:\work\english\src\lib\auth-storage.js`

## Store key

- `english-daily-store`

## Stored data

- remembered login state
- current session state
- local account records
- per-account practice progress
- wordbook data
- shortcut settings
- guest practice state

## Compatibility

Legacy browser keys are still migrated automatically when present.
