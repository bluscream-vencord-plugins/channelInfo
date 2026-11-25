/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin from "@utils/types";
import { Channel } from "@vencord/discord-types";
import { Menu } from "@webpack/common";

import { openChannelInfoModal } from "./ChannelInfoModal";

const ChannelMenuPatch: NavContextMenuPatchCallback = (children, { channel, thread }: { channel?: Channel; thread?: Channel; }) => {
    const target = thread ?? channel;
    if (!target) return;

    children.push(
        <Menu.MenuItem
            id="vc-channel-info"
            label="Channel Info"
            action={() => openChannelInfoModal(target)}
        />
    );
};

export default definePlugin({
    name: "ChannelInfo",
    description: "Shows info about a channel, including the configured and used voice region, status and permission overwrites.",
    authors: [{ name: "Bluscream", id: 467777925790564352n }],
    contextMenus: {
        "channel-context": ChannelMenuPatch,
        "thread-context": ChannelMenuPatch,
        "gdm-context": ChannelMenuPatch,
    }
});
