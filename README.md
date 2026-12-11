# DataCollection

A single-user clinical data capture playground with a synthetic particle helix and pulse wave. Move a pointer or tap the field to displace particles. The playground uses simulated signals and stores no clinical records.

## Run on Ubuntu

Install Node.js 22 or newer and Git. Check active TCP listeners and the proposed app port:

```sh
sudo ss -ltnp
sudo ss -ltnp 'sport = :3001'
```

A header with no rows in the second command means there is no TCP listener on port 3001. If you use Docker, `docker ps --format 'table {{.Names}}\t{{.Ports}}'` also shows published container ports.

```sh
git clone https://github.com/wiamoxxx/WebApp.git
cd WebApp
node server.mjs
```

The server listens on http://127.0.0.1:3001. No npm dependencies or build step. The initial local login is username `wiam` and password `123456`. Set `EDC_PASSWORD` before exposing the app publicly. Restarting clears all sessions. For a foreground test with a private password:

```bash
read -rsp 'Workspace password: ' EDC_PASSWORD; echo
export EDC_PASSWORD
node server.mjs
```

## Keep it running

Stop the foreground test with Ctrl+C. From the cloned directory, use a dedicated systemd service. This example assumes a system-wide Node installation accessible to the service user.

```bash
sudo install -d -m 755 /opt/datacollection
sudo cp -r server.mjs public /opt/datacollection/
sudo install -m 600 /dev/null /etc/datacollection.env
sudoedit /etc/datacollection.env
```

Enter `EDC_PASSWORD=your-new-password` in the file. Set `COOKIE_SECURE=true` on a second line for the public HTTPS deployment.

```bash
sudo tee /etc/systemd/system/datacollection.service >/dev/null <<UNIT
[Unit]
Description=DataCollection clinical playground
After=network.target

[Service]
DynamicUser=yes
WorkingDirectory=/opt/datacollection
ExecStart=$(command -v node) /opt/datacollection/server.mjs
EnvironmentFile=/etc/datacollection.env
Restart=on-failure
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now datacollection
sudo systemctl status datacollection
```

For updates, pull the repository, repeat the copy step and run `sudo systemctl restart datacollection`. To rotate the password, edit the environment file and restart the service. Inspect logs with `sudo journalctl -u datacollection -n 50`.

## Connect the portal

With cloudflared running on the same host, add a published application route for `edc.wiamox.com` with service `http://127.0.0.1:3001`. Keep the original HTTP Host header. The existing portal card opens that hostname. Use `PORT` to change the listener if needed and update the tunnel target to match.
