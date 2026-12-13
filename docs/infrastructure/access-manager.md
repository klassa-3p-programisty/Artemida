# Access Manager

[Back to documentation index](README.md)

The Access Manager administers the development web access gate. It organizes accounts into admin, tester, frontend and backend categories; these categories are organizational, not separate application roles. Passwords are entered interactively. The synchronization utility combines the category records and checks for duplicate usernames before publishing the merged access list.

| Operator command | Purpose |
| --- | --- |
| `sudo artemida-access help` | Show syntax |
| `sudo artemida-access list` | List accounts |
| `sudo artemida-access add tester example` | Create an illustrative test account |
| `sudo artemida-access passwd tester-example` | Change password |
| `sudo artemida-access remove tester-example` | Remove an account after confirmation |
| `sudo artemida-access sync` | Synchronize access records |

`artemida-access-sync` is the supporting synchronization utility. Use the manager's sync command for normal operations. These commands require an installed internal utility and administrator authorization. They do not create Linux or school application accounts. Source code and account inventories are excluded from this edition.
