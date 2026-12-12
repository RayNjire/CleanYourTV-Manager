import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";

export function AIHelp({ prompt }: { prompt: string }) {
    const [draft, setDraft] = useState(prompt);
    const [message, setMessage] = useState("");
    const [edited, setEdited] = useState(false);
    const [sourcePrompt, setSourcePrompt] = useState(prompt);
    const resultsChanged = edited && sourcePrompt !== prompt;
    const field = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (!edited) {
            setDraft(prompt);
            setSourcePrompt(prompt);
            setMessage("");
        }
    }, [prompt, edited]);
    async function copy() {
        try {
            await navigator.clipboard.writeText(draft);
            setMessage(
                "Prompt copied. Paste it into ChatGPT when you are ready.",
            );
        } catch {
            field.current?.focus();
            field.current?.select();
            setMessage(
                "Clipboard access is unavailable. The prompt is selected; use your device’s Copy command.",
            );
        }
    }
    return (
        <details className="ai-help">
            <summary>Stuck? Prepare a prompt for ChatGPT</summary>
            <p>
                This prompt updates as results change until you edit it. Remove
                private details before sharing. Opening ChatGPT sends none of
                this text automatically.
            </p>
            <label>
                Help prompt
                <textarea
                    ref={field}
                    value={draft}
                    onChange={(event) => {
                        setDraft(event.target.value);
                        setEdited(true);
                        setMessage("");
                    }}
                    rows={11}
                    spellCheck={false}
                />
            </label>
            {resultsChanged && (
                <p className="prompt-update-note" role="status">
                    New results are available. Your edits are preserved. Copy
                    any notes you want to keep before replacing this text with
                    the updated prompt.
                </p>
            )}
            {edited && draft !== prompt && (
                <button
                    type="button"
                    className="button button-link"
                    onClick={() => {
                        setDraft(prompt);
                        setSourcePrompt(prompt);
                        setEdited(false);
                    }}
                >
                    Use latest task prompt (replaces edits)
                </button>
            )}
            <div className="ai-help-actions">
                <button
                    type="button"
                    className="button"
                    onClick={copy}
                    disabled={!draft.trim()}
                >
                    Copy prompt
                </button>
                <a
                    className="button"
                    href="https://chatgpt.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Open ChatGPT <Icon name="external" size={16} />
                </a>
            </div>
            <p className="ai-help-message" role="status">
                {message}
            </p>
        </details>
    );
}
