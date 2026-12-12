import type { SetupStepId } from "./workflow";

export const setupCopy: Record<
    SetupStepId,
    { title: string; description: string; help: string }
> = {
    "computer-readiness": {
        title: "Check your computer",
        description:
            "Find out which tools your computer needs and how to install anything missing.",
        help: "Help with installing or locating Python, Android Platform Tools, JDK 17 and the Android SDK. Explain which tool is needed for which action. Ask for the installation error and operating system; do not assume a version is installed.",
    },
    "prepare-tv": {
        title: "Get your TV ready",
        description:
            "Prepare a working way to control the TV before connecting your computer.",
        help: "Help me find developer options and the appropriate debugging setting on my TV model. Explain pairing prompts and remote-control alternatives. I have not authorized TV changes.",
    },
    "connect-identify": {
        title: "Find and connect to your TV",
        description:
            "Choose the TV you intend to manage. Its reported name and your own nickname are separate.",
        help: "Troubleshoot discovery, a manual address, wireless pairing or authorization. Distinguish a pairing port from a connection port. Verify the responding TV before suggesting changes.",
    },
    compatibility: {
        title: "Check what this TV supports",
        description:
            "A successful connection does not establish that every feature is safe for this model.",
        help: "Explain the compatibility evidence needed for this TV model, Android version and firmware. Separate confirmed facts from guesses. Do not infer compatibility from the brand or an installed launcher.",
    },
    "backup-recovery": {
        title: "Save a way back",
        description:
            "Before changing anything, record the current setup and explain what can be restored.",
        help: "Help me understand the backup record, its storage location and restore limits. Distinguish saved settings and package states from a full firmware backup. Do not claim that a restore has been tested.",
    },
    "optional-debloat": {
        title: "Choose the features to keep",
        description:
            "This step is optional. Everything stays enabled unless you deliberately uncheck an eligible feature and confirm the plan.",
        help: "Explain the purpose and verified effects of each proposed service change. Checked means keep enabled; unchecked means proposed disable, never uninstall. Unknown or essential components must stay enabled. Do not provide a blanket debloat list.",
    },
    "install-launcher": {
        title: "Install and open the new Home screen",
        description:
            "Try the new screen temporarily, then continue to check your controls. You will choose your default Home screen in Step 8.",
        help: "Identify whether the problem occurred during building, signature verification, installation or temporarily opening the new Home app. Explain the visible effect of that specific action. Preserve the original launcher and signing identity; do not recommend uninstalling a working installation to bypass a mismatch.",
    },
    functionality: {
        title: "Check your controls and choose Home",
        description:
            "Check the features you kept, then choose which screen opens when you press Home. This choice can be changed later in My devices.",
        help: "Troubleshoot the specific failed remote, Home, Settings, input, streaming, casting or restart check. Ask what the user observed. Keep the original Home screen available; do not treat a checked box as hardware evidence. Intentionally disabled features are excluded, never marked Passed.",
    },
    personalize: {
        title: "Choose your wallpapers",
        description:
            "Choose your collection, then use Review & sync wallpapers below to start syncing and continue to personalization.",
        help: "Help with importing, image format, file size, wallpaper selection or rotation. Recommend 16:9 images around 300 KB or less without overwriting originals. Distinguish local preparation from transfer to the TV.",
    },
    appearance: {
        title: "Personalize your TV",
        description:
            "Try your selected images with separate Home screen and screensaver settings. Wallpaper syncing can continue while you work.",
        help: "Explain Home wallpaper darkening, dock opacity, rotation and layout separately from the launcher clock screensaver, its wallpaper darkening and its Home-only idle timer. Distinguish the sample from the actual TV and local drafts from applied settings. Settings jobs must wait for earlier jobs on the same TV. Preserve unrelated settings and files.",
    },
    "review-import": {
        title: "Review the existing installation",
        description:
            "Inspect an existing setup without reinstalling its launcher.",
        help: "Explain read-only inventory, inaccessible TV files and optional import into local storage. Preserve existing files, Home and settings.",
    },
    "finish-securely": {
        title: "Finish and close debugging access",
        description:
            "Check normal TV operation, close the setup connection and keep your reconnect instructions.",
        help: "Explain how to turn off the debugging method used for setup, what disconnection means and how to reconnect later. Use model-specific instructions when available. Do not claim a port is closed without an actual check.",
    },
};

export const optionalFeatures = [
    {
        id: "promotions",
        name: "Manufacturer recommendations (Bloatware)",
        purpose:
            "Some TVs use separate services to display suggested shows, branded channels or promotional rows on the manufacturer’s Home screen.",
        consequence:
            "Disabling an eligible recommendation service may remove those rows or channels. It does not remove advertising inside Netflix, YouTube or other apps. The exact package and its dependencies must be verified for your TV.",
        required: false,
    },
    {
        id: "reporting",
        name: "Usage and performance reporting",
        purpose:
            "These components may report which features are used, app activity or device performance to the manufacturer.",
        consequence:
            "Disabling a verified reporting service may reduce that reporting. It does not guarantee that all tracking stops, and an app with an unclear purpose must stay enabled.",
        required: false,
    },
    {
        id: "voice",
        name: "Voice search and assistant",
        purpose:
            "Lets a microphone button or voice assistant search for shows, open apps or respond to spoken requests.",
        consequence:
            "Disabling its supporting service may stop the microphone button and voice searches. Leave this checked if you want those controls.",
        required: false,
    },
    {
        id: "casting",
        name: "Casting from a phone or computer",
        purpose:
            "Allows compatible apps on another device to send video, music or a screen to the TV.",
        consequence:
            "Disabling the casting receiver may make this TV disappear from cast-device lists. It may also affect related sharing features.",
        required: false,
    },
    {
        id: "system",
        name: "TV system interface",
        purpose: "Provides essential TV controls and system screens.",
        consequence:
            "Always kept enabled. Removing access could make the TV difficult to operate.",
        required: true,
    },
    {
        id: "settings",
        name: "TV Settings",
        purpose:
            "Provides access to the TV’s network, picture, sound, device and recovery settings.",
        consequence: "Always kept enabled so you retain access to Settings.",
        required: true,
    },
    {
        id: "inputs",
        name: "HDMI, AV and live-TV controls",
        purpose:
            "Supports switching to connected equipment or the TV’s tuner where those features exist.",
        consequence:
            "Always kept enabled. These controls may be shared with other essential manufacturer services.",
        required: true,
    },
] as const;

export const controlTasks = [
    {
        id: "navigation",
        title: "Move around the new Home screen",
        instruction:
            "Use the arrow buttons on your working remote or control device. Move to several apps, select one and use Back to return.",
        expected:
            "The highlighted item moves correctly, the selected app opens and Back responds.",
        optional: false,
    },
    {
        id: "home-settings",
        title: "Return to Home and open Settings",
        instruction:
            "Press Home while the original Home screen is still the default. Open the TV’s Settings and leave it again. Reopen the new Home app for the remaining checks.",
        expected:
            "You can reach the original Home screen and Settings without relying on this manager.",
        optional: false,
    },
    {
        id: "inputs",
        title: "Check connected equipment or live TV",
        instruction:
            "If you use HDMI, AV or a TV aerial, switch to an input you normally watch and confirm picture, sound and the ability to return.",
        expected:
            "Your normal input works. Choose Not applicable if your device has no such inputs or you do not use them.",
        optional: true,
    },
    {
        id: "apps",
        title: "Open a streaming app you normally use",
        instruction:
            "Open an installed app, play something briefly and return using your normal controls. Do not share account details with the manager or a help prompt.",
        expected:
            "The app opens and your normal controls respond. Choose Not applicable if you do not use streaming apps.",
        optional: true,
    },
    {
        id: "voice",
        feature: "voice",
        title: "Try voice search",
        instruction:
            "If you use voice search, press the microphone button and try a search.",
        expected:
            "The voice feature you chose to keep still works. Choose Not applicable if you do not use it.",
        optional: true,
    },
    {
        id: "casting",
        feature: "casting",
        title: "Try casting to the TV",
        instruction:
            "If you use casting, send a short item from a normally connected phone or computer.",
        expected:
            "The TV appears as a casting destination and receives the item. Choose Not applicable if you do not use casting.",
        optional: true,
    },
    {
        id: "accessories",
        title: "Try paired accessories",
        instruction:
            "Try any Bluetooth headphones, speakers or other paired accessory you normally use.",
        expected:
            "The accessory still connects and works. Choose Not applicable if you do not use paired accessories.",
        optional: true,
    },
    {
        id: "restart",
        title: "Check a normal TV restart",
        instruction:
            "Only when no install or transfer is running, restart the TV using its normal menu. Wait for it to finish, then confirm that your controls and original Home screen are available.",
        expected:
            "The TV restarts normally and you can control it. Do not pull its power cable as a test.",
        optional: false,
    },
] as const;

export const finishTasks = [
    {
        id: "normal-use",
        title: "Make sure the TV works without this page",
        instruction:
            "Use your remote or another independent control method to open Home, Settings and an app or input you normally use.",
        expected:
            "Confirm that you can operate the TV before closing the setup connection.",
    },
    {
        id: "network-debug",
        title: "Turn off the wireless or network debugging used for setup",
        instruction:
            "On the TV, open its Developer options. If you enabled Wireless debugging, Network debugging or ADB debugging for this session, turn that setting off. Names differ by manufacturer.",
        expected:
            "The manager may disconnect. That is expected when you close its debugging connection.",
    },
    {
        id: "usb-debug",
        title: "Review USB debugging and trusted computers",
        instruction:
            "If USB debugging was enabled for this setup, turn it off when finished. Review the TV’s option for revoking debugging authorizations and remove computers you no longer want to trust.",
        expected:
            "Choose Not used if this method was not used. Revoking authorization means the computer must be approved again later.",
    },
    {
        id: "reconnect",
        title: "Save your reconnect instructions",
        instruction:
            "Keep your original Home screen and saved recovery files. When you return, choose My devices on the welcome page. Its reconnect guide will help you enable the TV’s supported debugging method again, enter the current TV address and connection port, approve your computer again if asked, and repeat the connection and identity checks. You do not need to reinstall the launcher.",
        expected:
            "Saving a nickname does not preserve authorization forever. Pairing codes or connection addresses may change.",
    },
] as const;
