import { Icon } from "../components/Icons";
import { BUNDLED_WALLPAPERS } from "../themeWallpapers";

interface AcknowledgementsProps {
    onBack: () => void;
}

const upstream = "https://github.com/Gathin23/cleanyourtv";
const source = `${upstream}/blob/3de030ded68a046cd45a79aab9e53fb031ce639b`;
const themes = [
    ...new Set(BUNDLED_WALLPAPERS.flatMap((item) => item.themes)),
].sort();

export function Acknowledgements({ onBack }: AcknowledgementsProps) {
    return (
        <main className="acknowledgements-page">
            <button className="button button-link" onClick={onBack}>
                <Icon name="arrow-left" size={18} />
                Back to welcome
            </button>
            <header className="page-heading">
                <h1>Acknowledgements</h1>
                <p>
                    The original work and open-source projects behind this
                    manager.
                </p>
            </header>

            <section aria-labelledby="upstream-credit">
                <h2 id="upstream-credit">Built on CleanYourTV</h2>
                <p>
                    Gathin (Gathin23) and the CleanYourTV contributors created
                    the original Android TV launcher and tools. This web manager
                    builds on their work, preserving their authorship and MIT
                    license. It is a separate project maintained in the RayNjire
                    repository.
                </p>
                <p>
                    The web interface is new manager project work. Its local
                    service checks tools installed on your computer. Connecting
                    it to the launcher for TV operations and managing permanent
                    local records are not implemented in this preview.
                </p>
                <p className="acknowledgement-links">
                    <a href={upstream} target="_blank" rel="noreferrer">
                        Original CleanYourTV repository{" "}
                        <Icon name="external" size={15} />
                    </a>
                    <a
                        href={`${source}/LICENSE`}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Upstream MIT license <Icon name="external" size={15} />
                    </a>
                </p>
                <p className="muted">
                    Upstream copyright © 2026 Gathin. Original license and
                    contributor notices remain in the source.
                </p>
            </section>

            <section aria-labelledby="wallpaper-credits">
                <h2 id="wallpaper-credits">Theme wallpapers</h2>
                <p>
                    The library contains 139 distinct wallpapers from 28
                    original CleanYourTV themes. The image bytes are unchanged.
                    Matching files appear once, and their original creator,
                    source and license notices are retained. Some images are CC0
                    or public domain; others retain CC BY, CC BY-SA or upstream
                    MIT terms.
                </p>
                <p className="acknowledgement-links">
                    <a
                        href="/wallpapers/credits/README.md"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Wallpaper credits and license index{" "}
                        <Icon name="external" size={15} />
                    </a>
                </p>
                <details className="theme-credit-details">
                    <summary>Credits by theme</summary>
                    <div className="acknowledgements-table-wrap">
                        <table className="acknowledgements-table">
                            <caption className="sr-only">
                                Bundled wallpaper theme sources and image counts
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Theme</th>
                                    <th scope="col">Images</th>
                                    <th scope="col">Source and notices</th>
                                </tr>
                            </thead>
                            <tbody>
                                {themes.map((theme) => (
                                    <tr key={theme}>
                                        <th scope="row">{theme}</th>
                                        <td>
                                            {
                                                BUNDLED_WALLPAPERS.filter(
                                                    (item) =>
                                                        item.themes.includes(
                                                            theme,
                                                        ),
                                                ).length
                                            }
                                        </td>
                                        <td>
                                            <a
                                                href={
                                                    "/wallpapers/credits/" +
                                                    theme +
                                                    ".md"
                                                }
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                Creator and license{" "}
                                                <Icon
                                                    name="external"
                                                    size={14}
                                                />
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
                <p className="muted">NASA does not endorse this project.</p>
            </section>

            <section aria-labelledby="example-font-credits">
                <h2 id="example-font-credits">
                    Finished-TV examples and fonts
                </h2>
                <p>
                    The welcome screen shows unchanged screenshots from Ambient
                    Glass (CleanYourTV contributors; alpine photograph by Ales
                    Krivec), Scenes (CleanYourTV contributors), Ridgelines
                    (CleanYourTV contributors), Twilight (Khushmansingh),
                    Midnight Glass (ruchira-edirisinghe) and Stockholm
                    (CleanYourTV contributors). These illustrate existing
                    setups, not the current user’s TV or compatibility. The
                    wallpaper backgrounds retain their respective source and
                    license notices. Application icons retain their owners’
                    trademarks.
                </p>
                <p className="acknowledgement-links">
                    <a
                        href="/examples/CREDITS.md"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Example sources and credits
                    </a>
                    <a
                        href="/fonts/BrunoAceSC-OFL.txt"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Bruno Ace SC · Astigmatic · SIL OFL 1.1
                    </a>
                    <a
                        href="/fonts/ChironGoRoundTC-OFL.txt"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Chiron GoRound TC · Tamcy and project authors · SIL OFL
                        1.1
                    </a>
                </p>
            </section>

            <section aria-labelledby="frontend-credits">
                <h2 id="frontend-credits">Frontend foundations</h2>
                <p>
                    These projects and the bundled icon set retain their own
                    authorship and licenses.
                </p>
                <ul className="framework-credits">
                    <li>
                        <a
                            href="https://react.dev/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            React and React DOM
                        </a>
                        <span>MIT</span>
                    </li>
                    <li>
                        <a
                            href="https://www.typescriptlang.org/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            TypeScript
                        </a>
                        <span>Apache 2.0</span>
                    </li>
                    <li>
                        <a
                            href="https://vite.dev/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            Vite
                        </a>
                        <span>MIT</span>
                    </li>
                    <li>
                        <a
                            href="https://tailwindcss.com/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            Tailwind CSS
                        </a>
                        <span>MIT</span>
                    </li>
                    <li>
                        <a
                            href="https://gsap.com/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            GSAP
                        </a>
                        <span>
                            <a
                                href="https://gsap.com/standard-license/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Standard License
                            </a>
                        </span>
                    </li>
                    <li>
                        <a
                            href="https://heroicons.com/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            Heroicons · Tailwind Labs
                        </a>
                        <span>
                            <a
                                href="/licenses/heroicons-MIT.txt"
                                target="_blank"
                                rel="noreferrer"
                            >
                                MIT
                            </a>
                        </span>
                    </li>
                </ul>
            </section>

            <footer className="acknowledgements-footer">
                <p>
                    Gathin and the original CleanYourTV contributors created the
                    launcher and tools. The interface and integration for this
                    manager are maintained separately. Listing a project or
                    creator here does not imply their endorsement.
                </p>
            </footer>
        </main>
    );
}
