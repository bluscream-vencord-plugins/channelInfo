# ChannelInfo

Equicord user plugin: adds "Channel Info" to the right-click menu of channels, threads and group DMs. It opens a window with everything about the channel, live as it changes:

- **Channel Info**: name, ID, type, server, category, position, creation date, NSFW, slowmode, flags, last message and topic. Voice channels also show their status.
- **Voice**: configured and available regions, the voice server and datacenter you're connected to, ping, packet loss, connection time, E2EE (DAVE) details, bitrate, user limit and video quality.
- **Members**: who's in the voice channel and whether they're muted, deafened, on camera or streaming. Click someone to open their profile.
- **Permissions**: the channel's permission overwrites per role and member.

Click any value to copy it, or copy everything as Markdown or JSON.

## Install

```sh
cd src/userplugins
git clone https://github.com/bluscream-vencord-plugins/channelInfo
```

Rebuild Equicord and enable ChannelInfo. Update with `git pull`.
