/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { Heading } from "@components/Heading";
import { classNameFactory } from "@utils/css";
import { copyWithToast, openUserProfile } from "@utils/discord";
import { Logger } from "@utils/Logger";
import { useAwaiter, useTimer } from "@utils/react";
import { Channel, RenderModalProps } from "@vencord/discord-types";
import { ChannelStatusStore, ChannelStore, Clickable, GuildMemberStore, GuildRoleStore, GuildStore, lodash, Modal, openModal, RTCConnectionStore, ScrollerThin, TabBar, useEffect, UserStore, useState, useStateFromStores, VoiceStateStore } from "@webpack/common";

import { buildBase, buildChannelInfo, buildMembers, buildOverwrites, buildVoice, channelRows, fetchVoiceRegions, hasVoiceStatus, isVoiceLike, Row, toMarkdown, useChannelStatus, VoiceChannelStartTimeStore, VoiceInfo, voiceMemberCount, voiceRows } from "./utils";

const cl = classNameFactory("vc-chinfo-");
const logger = new Logger("ChannelInfo");

const Tabs = {
    Info: "info",
    Voice: "voice",
    Members: "members",
    Permissions: "permissions",
} as const;
type Tab = typeof Tabs[keyof typeof Tabs];

export function openChannelInfoModal(channel: Channel) {
    openModal(props => (
        <ErrorBoundary>
            <ChannelInfoModal channelId={channel.id} modalProps={props} />
        </ErrorBoundary>
    ));
}

interface ModalProps {
    channelId: string;
    modalProps: RenderModalProps;
}

function ChannelInfoModal({ channelId, modalProps }: ModalProps) {
    const channel = useStateFromStores([ChannelStore], () => ChannelStore.getChannel(channelId), [channelId]);

    useEffect(() => {
        if (!channel) modalProps.onClose();
    }, [channel]);

    return channel ? <ChannelInfoContent channel={channel} modalProps={modalProps} /> : null;
}

function ChannelInfoContent({ channel, modalProps }: { channel: Channel; modalProps: RenderModalProps; }) {
    const [currentTab, setCurrentTab] = useState<Tab>(Tabs.Info);
    const voice = isVoiceLike(channel);
    const hasStatus = hasVoiceStatus(channel);

    useChannelStatus(channel);

    const [regions, regionsError, regionsPending] = useAwaiter(
        () => voice && channel.guild_id ? fetchVoiceRegions(channel.guild_id) : Promise.resolve(null),
        { deps: [channel.id], fallbackValue: null }
    );
    useEffect(() => {
        if (regionsError) logger.error("Fetching voice regions failed", regionsError);
    }, [regionsError]);

    const base = useStateFromStores([ChannelStore, GuildStore, UserStore], () => buildBase(channel), [channel], lodash.isEqual);
    const voiceInfo = useStateFromStores(
        [GuildStore, ChannelStatusStore, VoiceChannelStartTimeStore, RTCConnectionStore],
        () => voice ? buildVoice(channel, regions) : null,
        [channel, regions],
        lodash.isEqual
    );
    const memberCount = useStateFromStores([VoiceStateStore], () => voice ? voiceMemberCount(channel.id) : 0, [channel]);
    const overwriteCount = Object.keys(channel.permissionOverwrites).length;

    const tabs: [Tab, string][] = [[Tabs.Info, "Channel Info"]];
    if (voice) tabs.push([Tabs.Voice, "Voice"], [Tabs.Members, `Members (${memberCount})`]);
    if (base.guild) tabs.push([Tabs.Permissions, `Permissions (${overwriteCount})`]);

    const fullInfo = () => buildChannelInfo(channel, regions);

    return (
        <Modal
            {...modalProps}
            size="lg"
            title={base.name}
            subtitle={base.guild ? `${base.type} channel in ${base.guild.name}` : base.type}
            actions={[
                { text: "Copy as Markdown", variant: "secondary", onClick: () => copyWithToast(toMarkdown(channel, fullInfo()), "Copied channel info as Markdown.") },
                { text: "Copy as JSON", variant: "primary", onClick: () => copyWithToast(JSON.stringify(fullInfo(), null, 4), "Copied channel info as JSON.") },
            ]}
        >
            <TabBar
                type="top"
                look="brand"
                className={cl("tab-bar")}
                selectedItem={currentTab}
                onItemSelect={setCurrentTab}
            >
                {tabs.map(([id, label]) => (
                    <TabBar.Item key={id} id={id} className={cl("tab", { selected: currentTab === id })}>
                        {label}
                    </TabBar.Item>
                ))}
            </TabBar>

            <div className={cl("tab-content")}>
                {currentTab === Tabs.Info && <Fields rows={channelRows(base, voiceInfo, hasStatus)} />}
                {currentTab === Tabs.Voice && voiceInfo && (
                    <VoiceTab voiceInfo={voiceInfo} memberCount={memberCount} hasStatus={hasStatus} regionsPending={regionsPending} />
                )}
                {currentTab === Tabs.Members && <MembersTab channel={channel} />}
                {currentTab === Tabs.Permissions && <PermissionsTab channel={channel} />}
            </div>
        </Modal>
    );
}

interface VoiceTabProps {
    voiceInfo: VoiceInfo;
    memberCount: number;
    hasStatus: boolean;
    regionsPending: boolean;
}

function VoiceTab({ voiceInfo, memberCount, hasStatus, regionsPending }: VoiceTabProps) {
    useTimer({ interval: 1000 });
    const rows = voiceRows(voiceInfo, memberCount, hasStatus);
    return <Fields rows={regionsPending ? rows.map(([label, value]): Row => label === "Available Regions" ? [label, "Loading"] : [label, value]) : rows} />;
}

function Fields({ rows }: { rows: Row[]; }) {
    return (
        <div className={cl("info")}>
            {rows.map(([label, value]) => (
                <div className={cl("pair")} key={label}>
                    <Heading>{label}</Heading>
                    <Clickable className={cl("value")} onClick={() => copyWithToast(value)}>{value}</Clickable>
                </div>
            ))}
        </div>
    );
}

function MembersTab({ channel }: { channel: Channel; }) {
    const members = useStateFromStores([VoiceStateStore, GuildMemberStore, UserStore], () => buildMembers(channel), [channel], lodash.isEqual);
    if (!members.length) return <span className={cl("muted")}>Nobody is connected.</span>;

    return (
        <ScrollerThin fade className={cl("scroller")}>
            {members.map(m => (
                <Clickable
                    key={m.id}
                    className={cl("row")}
                    onClick={() => openUserProfile(m.id).catch(err => logger.error("Opening profile failed", err))}
                >
                    <span>{m.name}</span>
                    <span className={cl("muted")}>{m.flags.join(", ")}</span>
                </Clickable>
            ))}
        </ScrollerThin>
    );
}

function PermissionsTab({ channel }: { channel: Channel; }) {
    const overwrites = useStateFromStores([GuildRoleStore, UserStore], () => buildOverwrites(channel), [channel], lodash.isEqual);
    if (!overwrites.length) return <span className={cl("muted")}>This channel has no permission overwrites.</span>;

    return (
        <ScrollerThin fade className={cl("scroller")}>
            {overwrites.map(o => (
                <div key={o.id} className={cl("overwrite")}>
                    <Heading>{o.type === "role" ? o.name : `@${o.name}`}</Heading>
                    {o.allow.length > 0 && <div className={cl("allow")}>Allow: {o.allow.join(", ")}</div>}
                    {o.deny.length > 0 && <div className={cl("deny")}>Deny: {o.deny.join(", ")}</div>}
                </div>
            ))}
        </ScrollerThin>
    );
}
