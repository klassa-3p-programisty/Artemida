# Security principles

[Back to documentation index](README.md)

Use individual operator accounts, SSH public-key authentication, least privilege and HTTPS. Keep database and cache services off public interfaces. Review Docker port bindings as well as host firewall rules. Maintain operating system updates and certificate renewal.

Never commit real environment files, private keys, passwords, session cookies, password hashes, database dumps or operational logs. Use placeholders in examples. Keep infrastructure inventories, access lists and internal security findings in restricted documentation.

Web access, operating system access and application roles are distinct authorization layers. Do not treat access to a development site as permission to administer it.
