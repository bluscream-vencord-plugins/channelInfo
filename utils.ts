/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { makeLazy } from "@utils/lazy";
import { formatDurationMs, humanFriendlyJoin } from "@utils/text";
import { Channel, FluxStore, RTCConnectionPacketStats } from "@vencord/discord-types";
import { ChannelType, PermissionOverwriteType, VideoQualityMode } from "@vencord/discord-types/enums";
import { findByCodeLazy, findStoreLazy } from "@webpack";
import { ChannelStatusStore, ChannelStore, Constants, GuildMemberStore, GuildRoleStore, GuildStore, PermissionsBits, RestAPI, RTCConnectionStore, SnowflakeUtils, UserStore, VoiceStateStore } from "@webpack/common";

import { PATTERNS } from "./patterns";

export const VoiceChannelStartTimeStore = findStoreLazy(PATTERNS.voiceChannelStartTimeStore) as FluxStore & {
    getStartTime(channel: Channel): number | undefined;
};
export const useChannelStatus = findByCodeLazy(...PATTERNS.useChannelStatus) as (channel: Channel) => string | undefined;

const permissionEntries = makeLazy(() => Object.entries(PermissionsBits).filter(([, bit]) => bit !== 0n));

export interface VoiceRegion {
    id: string;
    name: string;
    custom: boolean;
    deprecated: boolean;
    optimal: boolean;
}

interface RTCConnectionDetails {
    endpoint: string | null;
    port: number | null;
    protocol: string | null;
    voiceVersion: string | null;
    rtcWorkerVersion: string | null;
}

export interface Datacenter {
    code: string;
    location: string | null;
    cluster: number | null;
    serverId: string;
}

export interface ConnectionInfo {
    state: string;
    hostname: string | null;
    datacenter: Datacenter | null;
    endpoint: string | null;
    mediaPort: number | null;
    protocol: string | null;
    voiceServerVersion: string | null;
    rtcWorkerVersion: string | null;
    quality: string;
    averagePing: number | null;
    lastPing: number | null;
    outboundLossRate: number | null;
    packets: RTCConnectionPacketStats | null;
    connectedSince: number | null;
    mediaSessionId: string | null;
    rtcConnectionId: string | null;
    secureFramesVersion: number | null;
    secureFramesEpochAuthenticator: string | null;
}

export interface VoiceInfo {
    configuredRegion: VoiceRegion | null;
    availableRegions: VoiceRegion[];
    vipRegions: boolean;
    bitrate: number;
    userLimit: number;
    videoQualityMode: string;
    status: string | null;
    activeSince: string | null;
    connection: ConnectionInfo | null;
}

export interface MemberInfo {
    id: string;
    name: string;
    username: string;
    flags: string[];
}

export interface OverwriteInfo {
    id: string;
    type: "role" | "member";
    name: string;
    allow: string[];
    deny: string[];
}

export interface BaseInfo {
    id: string;
    name: string;
    type: string;
    url: string;
    guild: { id: string; name: string; } | null;
    parent: { id: string; name: string; } | null;
    position: number | null;
    createdAt: string;
    topic: string | null;
    nsfw: boolean;
    slowmodeSeconds: number;
    flags: number;
    lastMessageId: string | null;
}

export interface ChannelInfo extends BaseInfo {
    voice: VoiceInfo | null;
    members: MemberInfo[];
    permissionOverwrites: OverwriteInfo[];
}

const CHANNEL_TYPE_NAMES: Partial<Record<ChannelType, string>> = {
    [ChannelType.GUILD_TEXT]: "Text",
    [ChannelType.DM]: "DM",
    [ChannelType.GUILD_VOICE]: "Voice",
    [ChannelType.GROUP_DM]: "Group DM",
    [ChannelType.GUILD_CATEGORY]: "Category",
    [ChannelType.GUILD_ANNOUNCEMENT]: "Announcement",
    [ChannelType.ANNOUNCEMENT_THREAD]: "Announcement Thread",
    [ChannelType.PUBLIC_THREAD]: "Public Thread",
    [ChannelType.PRIVATE_THREAD]: "Private Thread",
    [ChannelType.GUILD_STAGE_VOICE]: "Stage",
    [ChannelType.GUILD_DIRECTORY]: "Directory",
    [ChannelType.GUILD_FORUM]: "Forum",
    [ChannelType.GUILD_MEDIA]: "Media",
};

const VIDEO_QUALITY_NAMES: Record<VideoQualityMode, string> = {
    [VideoQualityMode.AUTO]: "Auto",
    [VideoQualityMode.FULL]: "720p",
};

const AIRPORT_LOCATIONS: Record<string, string> = {
    ams: "Amsterdam",
    arn: "Stockholm",
    atl: "Atlanta",
    bom: "Mumbai",
    cdg: "Paris",
    dfw: "Dallas",
    eze: "Buenos Aires",
    fra: "Frankfurt",
    gru: "São Paulo",
    hel: "Helsinki",
    hkg: "Hong Kong",
    iad: "Washington DC",
    icn: "Seoul",
    jnb: "Johannesburg",
    lax: "Los Angeles",
    lhr: "London",
    mad: "Madrid",
    mia: "Miami",
    mxp: "Milan",
    nrt: "Tokyo",
    ord: "Chicago",
    rtm: "Rotterdam",
    scl: "Santiago",
    sea: "Seattle",
    sin: "Singapore",
    sjc: "San Jose",
    syd: "Sydney",
    waw: "Warsaw",
    yyz: "Toronto",
};

export function isVoiceLike(channel: Channel) {
    return channel.type === ChannelType.GUILD_VOICE || channel.type === ChannelType.GUILD_STAGE_VOICE;
}

export async function fetchVoiceRegions(guildId: string): Promise<VoiceRegion[]> {
    const res = await RestAPI.get({ url: Constants.Endpoints.REGIONS(guildId) });
    return res.body as VoiceRegion[];
}

function permissionNames(bits: bigint) {
    return permissionEntries()
        .filter(([, bit]) => (bits & bit) === bit)
        .map(([name]) => name);
}

function parseDatacenter(hostname: string): Datacenter | null {
    const match = hostname.match(PATTERNS.datacenterHostname);
    if (!match) return null;

    const [, code, cluster, serverId] = match;
    return {
        code,
        location: AIRPORT_LOCATIONS[code] ?? null,
        cluster: cluster ? Number(cluster) : null,
        serverId,
    };
}

function buildConnection(channelId: string): ConnectionInfo | null {
    if (RTCConnectionStore.getChannelId() !== channelId) return null;

    const hostname = RTCConnectionStore.getHostname() || null;
    const averagePing = RTCConnectionStore.getAveragePing();
    const duration = RTCConnectionStore.getDuration();
    const secureFrames = RTCConnectionStore.getSecureFramesState();
    const conn: RTCConnectionDetails | null = RTCConnectionStore.getRTCConnection();

    return {
        state: RTCConnectionStore.getState(),
        hostname,
        datacenter: hostname ? parseDatacenter(hostname) : null,
        endpoint: conn?.endpoint ?? null,
        mediaPort: conn?.port ?? null,
        protocol: conn?.protocol ?? null,
        voiceServerVersion: conn?.voiceVersion ?? null,
        rtcWorkerVersion: conn?.rtcWorkerVersion ?? null,
        quality: RTCConnectionStore.getQuality(),
        averagePing: Number.isFinite(averagePing) ? Math.round(averagePing) : null,
        lastPing: RTCConnectionStore.getLastPing() ?? null,
        outboundLossRate: RTCConnectionStore.getOutboundLossRate() ?? null,
        packets: RTCConnectionStore.getPacketStats() ?? null,
        connectedSince: duration != null ? Math.round((Date.now() - duration) / 1000) * 1000 : null,
        mediaSessionId: RTCConnectionStore.getMediaSessionId() ?? null,
        rtcConnectionId: RTCConnectionStore.getRTCConnectionId() ?? null,
        secureFramesVersion: secureFrames?.version ?? null,
        secureFramesEpochAuthenticator: secureFrames?.epochAuthenticator ?? null,
    };
}

export function buildVoice(channel: Channel, regions: VoiceRegion[] | null): VoiceInfo {
    const hasStatus = hasVoiceStatus(channel);
    const startTime = hasStatus ? VoiceChannelStartTimeStore.getStartTime(channel) : undefined;
    const { rtcRegion } = channel;
    const configuredRegion = rtcRegion == null
        ? null
        : regions?.find(r => r.id === rtcRegion) ?? { id: rtcRegion, name: rtcRegion, custom: false, deprecated: false, optimal: false };
    const videoMode = channel.videoQualityMode ?? VideoQualityMode.AUTO;

    return {
        configuredRegion,
        availableRegions: regions ?? [],
        vipRegions: GuildStore.getGuild(channel.guild_id)?.features.has(PATTERNS.vipRegionsFeature) ?? false,
        bitrate: channel.bitrate,
        userLimit: channel.userLimit,
        videoQualityMode: VIDEO_QUALITY_NAMES[videoMode] ?? `Unknown (${videoMode})`,
        status: hasStatus ? ChannelStatusStore.getChannelStatus(channel)?.trim() || null : null,
        activeSince: startTime ? new Date(startTime).toISOString() : null,
        connection: buildConnection(channel.id),
    };
}

export function voiceMemberCount(channelId: string) {
    return Object.keys(VoiceStateStore.getVoiceStatesForChannel(channelId)).length;
}

export function buildMembers(channel: Channel): MemberInfo[] {
    return Object.values(VoiceStateStore.getVoiceStatesForChannel(channel.id)).map(state => {
        const user = UserStore.getUser(state.userId);
        const nick = channel.guild_id ? GuildMemberStore.getNick(channel.guild_id, state.userId) : null;
        const flags = [
            state.mute && "server muted",
            state.deaf && "server deafened",
            state.selfMute && "muted",
            state.selfDeaf && "deafened",
            state.selfVideo && "camera",
            state.selfStream && "streaming",
            state.suppress && "suppressed",
        ].filter((f): f is string => typeof f === "string");

        return {
            id: state.userId,
            name: nick ?? user?.globalName ?? user?.username ?? state.userId,
            username: user?.username ?? "unknown",
            flags,
        };
    });
}

export function buildOverwrites(channel: Channel): OverwriteInfo[] {
    return Object.values(channel.permissionOverwrites).map(ow => {
        const isRole = ow.type === PermissionOverwriteType.ROLE;
        const name = isRole
            ? GuildRoleStore.getRole(channel.guild_id, ow.id)?.name ?? ow.id
            : UserStore.getUser(ow.id)?.username ?? ow.id;
        return {
            id: ow.id,
            type: isRole ? "role" : "member",
            name,
            allow: permissionNames(ow.allow),
            deny: permissionNames(ow.deny),
        };
    });
}

function channelName(channel: Channel) {
    if (channel.name) return channel.name;
    const names = channel.recipients?.map(id => {
        const user = UserStore.getUser(id);
        return user?.globalName ?? user?.username ?? id;
    }) ?? [];
    return names.length ? humanFriendlyJoin(names) : "-";
}

export function buildBase(channel: Channel): BaseInfo {
    const guild = channel.guild_id ? GuildStore.getGuild(channel.guild_id) : null;
    const parent = channel.parent_id ? ChannelStore.getChannel(channel.parent_id) : null;

    return {
        id: channel.id,
        name: channelName(channel),
        type: CHANNEL_TYPE_NAMES[channel.type] ?? `Unknown (${channel.type})`,
        url: `${location.origin}/channels/${channel.guild_id ?? "@me"}/${channel.id}`,
        guild: guild ? { id: guild.id, name: guild.name } : null,
        parent: parent ? { id: parent.id, name: parent.name } : null,
        position: guild ? channel.position : null,
        createdAt: new Date(SnowflakeUtils.extractTimestamp(channel.id)).toISOString(),
        topic: channel.topic || null,
        nsfw: channel.nsfw,
        slowmodeSeconds: channel.rateLimitPerUser,
        flags: channel.flags,
        lastMessageId: channel.lastMessageId,
    };
}

export function buildChannelInfo(channel: Channel, regions: VoiceRegion[] | null): ChannelInfo {
    const voice = isVoiceLike(channel);
    return {
        ...buildBase(channel),
        voice: voice ? buildVoice(channel, regions) : null,
        members: voice ? buildMembers(channel) : [],
        permissionOverwrites: channel.guild_id ? buildOverwrites(channel) : [],
    };
}

export type Row = [label: string, value: string];

function date(iso: string) {
    return new Date(iso).toLocaleString();
}

function seconds(total: number) {
    return formatDurationMs(total * 1000, true);
}

export function hasVoiceStatus(channel: Channel) {
    return channel.type === ChannelType.GUILD_VOICE;
}

export function channelRows(info: BaseInfo, voice: VoiceInfo | null, hasStatus: boolean): Row[] {
    return [
        ["Name", info.name],
        ["ID", info.id],
        ["Type", info.type],
        ...hasStatus ? [["Status", voice?.status ?? "-"] satisfies Row] : [],
        ["Server", info.guild ? `${info.guild.name} (${info.guild.id})` : "-"],
        ["Category / Parent", info.parent ? `${info.parent.name} (${info.parent.id})` : "-"],
        ["Position", info.position?.toString() ?? "-"],
        ["Created At", date(info.createdAt)],
        ["NSFW", info.nsfw ? "Yes" : "No"],
        ["Slowmode", info.slowmodeSeconds ? seconds(info.slowmodeSeconds) : "Off"],
        ["Flags", info.flags.toString()],
        ["Last Message ID", info.lastMessageId ?? "-"],
        ...voice && !info.topic ? [] : [["Topic", info.topic ?? "-"] satisfies Row],
    ];
}

export function voiceRows(voice: VoiceInfo, memberCount: number, hasStatus: boolean): Row[] {
    const c = voice.connection;
    const region = voice.configuredRegion;
    const regionFlags = region && [region.optimal && "optimal", region.deprecated && "deprecated", region.custom && "custom"].filter(Boolean).join(", ");
    const dc = c?.datacenter;

    const rows: Row[] = [
        ["Configured Region", region ? `${region.name} (${region.id})` : "Automatic"],
        ["Region Flags", regionFlags || "-"],
        ["Available Regions", voice.availableRegions.length ? voice.availableRegions.map(r => r.name).join(", ") : "-"],
        ["VIP Regions", voice.vipRegions ? "Yes" : "No"],
        ["Voice Server In Use", c ? c.hostname ?? "Waiting for endpoint" : "Not connected to this channel"],
        ...hasStatus ? [["Active Since", voice.activeSince ? date(voice.activeSince) : "-"] satisfies Row] : [],
        ["Connected Users", voice.userLimit ? `${memberCount} / ${voice.userLimit}` : `${memberCount}`],
        ["Bitrate", `${voice.bitrate / 1000} kbps`],
        ["User Limit", voice.userLimit ? voice.userLimit.toString() : "Unlimited"],
        ["Video Quality", voice.videoQualityMode],
    ];
    if (!c) return rows;

    return rows.concat([
        ["Datacenter", dc ? `${dc.location ?? "Unknown"} (${dc.code.toUpperCase()})` : "-"],
        ["Datacenter Cluster", dc?.cluster?.toString() ?? "-"],
        ["Server ID", dc?.serverId ?? "-"],
        ["Signaling Endpoint", c.endpoint ?? "-"],
        ["Media Port", c.mediaPort?.toString() ?? "-"],
        ["Protocol", c.protocol ?? "-"],
        ["Voice Server Version", c.voiceServerVersion ?? "-"],
        ["RTC Worker Version", c.rtcWorkerVersion ?? "-"],
        ["Connection State", c.state],
        ["Quality", c.quality],
        ["Average Ping", c.averagePing != null ? `${c.averagePing} ms` : "-"],
        ["Last Ping", c.lastPing != null ? `${c.lastPing} ms` : "-"],
        ["Outbound Loss", c.outboundLossRate != null ? `${c.outboundLossRate}%` : "-"],
        ["Packets Sent (lost)", c.packets ? `${c.packets.packets_sent} (${c.packets.packets_sent_lost})` : "-"],
        ["Packets Received (lost)", c.packets ? `${c.packets.packets_received} (${c.packets.packets_received_lost})` : "-"],
        ["Connected For", c.connectedSince != null ? seconds(Math.max(0, Math.round((Date.now() - c.connectedSince) / 1000))) : "-"],
        ["E2EE (DAVE) Version", c.secureFramesVersion?.toString() ?? "-"],
        ["E2EE Epoch Authenticator", c.secureFramesEpochAuthenticator ?? "-"],
        ["Media Session ID", c.mediaSessionId ?? "-"],
        ["RTC Connection ID", c.rtcConnectionId ?? "-"],
    ]);
}

function cell(value: string) {
    return value.replace(PATTERNS.markdownPipe, "\\|").replace(PATTERNS.markdownNewline, " ");
}

function table(headers: string[], rows: string[][]) {
    return [
        `| ${headers.join(" | ")} |`,
        `| ${headers.map(() => "---").join(" | ")} |`,
        ...rows.map(r => `| ${r.map(cell).join(" | ")} |`),
    ].join("\n");
}

export function toMarkdown(channel: Channel, info: ChannelInfo) {
    const hasStatus = hasVoiceStatus(channel);
    const parts = [`## ${info.name}`, `<${info.url}>`, table(["Field", "Value"], channelRows(info, info.voice, hasStatus))];

    if (info.voice) parts.push("### Voice", table(["Field", "Value"], voiceRows(info.voice, info.members.length, hasStatus)));
    if (info.members.length) {
        parts.push(`### Members (${info.members.length})`, table(
            ["Name", "Username", "ID", "State"],
            info.members.map(m => [m.name, m.username, m.id, m.flags.join(", ") || "-"])
        ));
    }
    if (info.permissionOverwrites.length) {
        parts.push(`### Permission Overwrites (${info.permissionOverwrites.length})`, table(
            ["Target", "Type", "Allow", "Deny"],
            info.permissionOverwrites.map(o => [`${o.name} (${o.id})`, o.type, o.allow.join(", ") || "-", o.deny.join(", ") || "-"])
        ));
    }

    return parts.join("\n\n");
}
