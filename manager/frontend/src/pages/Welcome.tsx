import { Icon } from "../components/Icons";
import { WelcomeShowcase } from "../components/WelcomeShowcase";

interface WelcomeProps {
    active: boolean;
    onNavigate: (
        screen: "devices" | "setup" | "library" | "acknowledgements",
    ) => void;
}

const destinations = [
    {
        screen: "devices",
        icon: "tv",
        title: "My devices",
        description: "Connect an existing TV, with guidance",
    },
    {
        screen: "setup",
        icon: "wand",
        title: "Set up a new TV",
        description: "Follow the guided setup",
    },
    {
        screen: "library",
        icon: "image",
        title: "Wallpaper library",
        description: "Organize and preview wallpapers",
    },
] as const;

export function Welcome({ onNavigate, active }: WelcomeProps) {
    return (
        <main className="welcome-page">
            <WelcomeShowcase active={active}>
                <div className="welcome-content">
                    <h1>
                        Welcome to
                        <br />
                        Clean Your TV Manager
                    </h1>
                    <p className="welcome-subtitle">
                        Is this a new TV or one already set up? Choose your
                        route below, or prepare your wallpaper collection.
                    </p>
                    <div
                        className="welcome-choices"
                        aria-label="Choose where to begin"
                    >
                        {destinations.map((destination) => (
                            <button
                                className="welcome-choice"
                                key={destination.screen}
                                onClick={() => onNavigate(destination.screen)}
                            >
                                <Icon name={destination.icon} size={44} />
                                <span className="welcome-choice-title">
                                    {destination.title}
                                </span>
                                <span className="welcome-choice-description">
                                    {destination.description}
                                </span>
                                <Icon
                                    name="arrow-right"
                                    size={26}
                                    className="welcome-choice-arrow"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            </WelcomeShowcase>
            <footer className="welcome-credit">
                <p>
                    Built on Gathin23’s CleanYourTV launcher and original tools.
                </p>
                <button
                    className="button-link"
                    onClick={() => onNavigate("acknowledgements")}
                >
                    Acknowledgements
                </button>
            </footer>
        </main>
    );
}
