import type { ToolId } from "./api";

export const requirementGuides: {
    id: ToolId;
    name: string;
    purpose: string;
    steps: string[];
    href: string;
    link: string;
}[] = [
    {
        id: "python",
        name: "Python",
        purpose:
            "Runs the local service and the existing CleanYourTV tools on this computer.",
        steps: [
            "Open Python downloads using the button below. Choose the Windows installer for Python 3.11 or newer. If the check has already found a compatible Python installation, keep it.",
            "Run the installer and follow its instructions. Make the Python command or Windows Python launcher available when that option is offered.",
            "Close the manager window and double-click Start Manager.cmd again. The startup window explains any missing service dependencies before opening the website.",
            "Return here and select Check again. A successful result shows the Python version and executable used by the service.",
        ],
        href: "https://www.python.org/downloads/",
        link: "Open Python downloads",
    },
    {
        id: "adb",
        name: "Android Platform Tools",
        purpose:
            "Provides ADB, the tool used to communicate with a compatible Android TV. Checking its version does not connect to a TV.",
        steps: [
            "Open the official Platform Tools download below and choose the Windows ZIP. Android Studio is not required just to obtain ADB.",
            "Extract the ZIP into a permanent folder. Inside platform-tools, you should find adb.exe. Do not run it from inside the ZIP.",
            "If you already use Android Studio, keep its existing SDK and platform-tools installation. The checker looks in the configured SDK, the usual Android SDK folder and PATH.",
            "For a separate installation, add the extracted platform-tools folder to your Windows user PATH. Search Windows Settings for “Edit environment variables for your account”, open Path, choose New and add that folder.",
            "Close and restart the manager so it receives the updated environment, then select Check again. The result should show the detected ADB location and version.",
        ],
        href: "https://developer.android.com/tools/releases/platform-tools",
        link: "Download Android Platform Tools",
    },
    {
        id: "java",
        name: "Java 17 (JDK)",
        purpose:
            "Builds the new Home application. A JDK includes both Java and its compiler; a runtime alone is insufficient.",
        steps: [
            "Open the Temurin download below. Select version 17, Windows and the JDK package, then download its installer.",
            "Run the installer. Keep other Java versions if other projects use them; you do not need to uninstall them.",
            "Where offered, enable the installer’s JAVA_HOME and PATH options for this JDK. The checker also looks in common JDK installation folders.",
            "Restart the manager and select Check again. Both Java 17 and javac 17 must be found. The result shows which JDK will be used.",
        ],
        href: "https://adoptium.net/temurin/releases/?version=17",
        link: "Download Temurin JDK 17",
    },
    {
        id: "sdk",
        name: "Android SDK",
        purpose:
            "Provides the platform and build tools required by this launcher: Android Platform 34 and Build Tools 34.0.0.",
        steps: [
            "If Android Studio is already installed, open it and choose More Actions → SDK Manager from the welcome screen, or Tools → SDK Manager in an open project.",
            "Under SDK Platforms, select Android 14 / API 34. Under SDK Tools, enable Show Package Details and select Android SDK Build-Tools 34.0.0. Keep Android SDK Platform-Tools installed too.",
            "Choose Apply and accept the displayed licenses to download the selected components. Keep the SDK location shown at the top of SDK Manager.",
            "The checker reads ANDROID_HOME, ANDROID_SDK_ROOT, the launcher’s local.properties file and the usual Windows Android SDK folder. If you use another location, configure ANDROID_HOME to that SDK folder.",
            "Restart the manager and select Check again. It checks for android.jar and the required build-tool files; a successful check does not claim that a launcher build has already succeeded.",
        ],
        href: "https://developer.android.com/studio/intro/update#sdk-manager",
        link: "Open the Android SDK installation guide",
    },
];
