# Troubleshooting

[Back to documentation index](README.md)

Start with read-only checks and record the affected component and recent changes. Preserve logs securely before restarting services.

| Symptom | First action |
| --- | --- |
| Authentication rejected | Verify which authorization layer returned the response |
| API unavailable | Inspect backend health and proxy connectivity |
| Blank frontend | Check browser console, asset requests and release compatibility |
| Database connection error | Verify target, credentials and database availability |
| Login/session failure | Check Redis connectivity and application authentication |
| Migration error | Inspect migration state; do not blindly retry or reset |
| Deployment rejected | Check prerequisites and source working tree |
| Backup error | Review job outcome and storage capacity |

Escalate shared-environment incidents to infrastructure operators. Do not publish raw logs, credentials or student records in public issues.
