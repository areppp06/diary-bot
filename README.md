# Rayyan's Diary Application

A full-stack web application for publishing a public diary system with Discord bot integration for content management and notification delivery.

## Features

### Web App
- **Homepage Feed**: Display diary entries with title, content, and relative timestamps
- **Responsive Design**: Fully responsive layout for mobile and desktop
- **Auto-refresh**: Automatic updates every 30 seconds
- **Modern UI**: Clean, minimal design using TailwindCSS

### Discord Bot Integration
- **/postdiary**: Post new diary entries via Discord slash commands
- **/managediary**: Update or delete existing diary entries
- **DM Notifications**: Automatic DM notifications when new entries are posted
- **Error Handling**: Graceful handling of failed DMs

### Technical Stack
- **Backend**: Node.js + Express
- **Database**: SQLite
- **Frontend**: HTML + TailwindCSS + Vanilla JavaScript
- **Discord Bot**: discord.js v14+
- **API**: RESTful endpoints with proper error handling

## Project Structure

```
raydiary/
├── server/
│   ├── app.js           # Main Express server
│   ├── db.js           # Database configuration
│   └── routes/
│       └── diaries.js  # Diary API routes
├── bot/
│   ├── bot.js          # Discord bot main file
│   ├── config.js       # Bot configuration
│   └── commands/
│       ├── postdiary.js    # Post diary command
│       └── managediary.js  # Manage diary command
├── public/
│   └── index.html       # Frontend HTML
├── package.json         # Dependencies
├── .env.example        # Environment variables template
└── README.md          # This file
```

## Setup Instructions

### 1. Install Dependencies

```bash
cd raydiary
npm install
```

### 2. Environment Configuration

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Edit `.env` with your Discord bot configuration:

```env
# Discord Bot Configuration
DISCORD_TOKEN=your_discord_bot_token_here
CLIENT_ID=your_bot_client_id_here
GUILD_ID=your_guild_id_here
NOTIFY_USER_IDS=user1_id,user2_id,user3_id

# Application Configuration
PORT=6767
BASE_URL=https://rayyan.arepp.cloud
NODE_ENV=development
```

### 3. Database Setup

The database will be automatically created when you start the server. A `diaries.db` file will be created in the `server/` directory.

### 4. Register Discord Bot Commands

1. Invite your bot to your Discord server with the appropriate permissions
2. Register the slash commands by running the bot once

### 5. Start the Application

#### Development Mode

```bash
# Start the web server
npm start

# In a separate terminal, start the Discord bot
npm run bot
```

#### Production Mode

See the systemd service setup below for auto-start on boot.

## API Endpoints

### GET /api/diaries
Retrieve all diary entries sorted by newest first.

**Response:**
```json
[
  {
    "id": 1,
    "title": "My First Entry",
    "content": "This is my first diary entry!",
    "created_at": "2026-04-21T06:30:00.000Z"
  }
]
```

### POST /api/diaries
Create a new diary entry.

**Request Body:**
```json
{
  "title": "Entry Title",
  "content": "Entry content here"
}
```

**Response:**
```json
{
  "id": 1,
  "title": "Entry Title",
  "content": "Entry content here"
}
```

### PUT /api/diaries/:id
Update a diary entry's content.

**Request Body:**
```json
{
  "content": "Updated content here"
}
```

### DELETE /api/diaries/:id
Delete a diary entry.

## Discord Commands

### /postdiary
- **Title**: The title of the diary entry (required)
- **Content**: The content of the diary entry (required)

### /managediary
- Select a diary entry from the dropdown menu
- Choose to **Update** the content or **Delete** the entry

## Systemd Service Setup

### 1. Create Service Files

```bash
# Create systemd service for the web server
sudo tee /etc/systemd/system/raydiary.service > /dev/null <<EOF
[Unit]
Description=Rayyan's Diary Web Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root/.openclaw/workspace/raydiary
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=6767

[Install]
WantedBy=multi-user.target
EOF

# Create systemd service for the Discord bot
sudo tee /etc/systemd/system/raydiary-bot.service > /dev/null <<EOF
[Unit]
Description=Rayyan's Discord Bot
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root/.openclaw/workspace/raydiary
ExecStart=/usr/bin/npm run bot
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF
```

### 2. Enable and Start Services

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable services to start on boot
sudo systemctl enable raydiary
sudo systemctl enable raydiary-bot

# Start services immediately
sudo systemctl start raydiary
sudo systemctl start raydiary-bot

# Check status
sudo systemctl status raydiary
sudo systemctl status raydiary-bot
```

### 3. View Logs

```bash
# Web server logs
sudo journalctl -u raydiary -f

# Bot logs
sudo journalctl -u raydiary-bot -f
```

## Accessing the Application

Once running, you can access the web application at:
- **Local**: http://localhost:6767
- **Network**: http://your-server-ip:6767

## Troubleshooting

### Database Issues
- Ensure the server has write permissions for the `server/` directory
- Check if the database file is created properly

### Discord Bot Issues
- Verify your bot token and client ID are correct
- Ensure the bot has the necessary permissions in your server
- Check the bot logs for error messages

### Service Issues
- Use `systemctl status raydiary` to check if the service is running
- Check logs with `journalctl -u raydiary -f`
- Verify environment variables are set correctly

## Contributing

This is a personal project. Feel free to suggest improvements or report issues.

## License

MIT License