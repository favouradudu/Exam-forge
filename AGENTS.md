<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Study-data persistence
- Keep the browser copy as the immediate local cache, and sync the complete account-owned study state through an authenticated, owner-scoped cloud record so it restores on another device.
- Keep question-origin ELI10 dialogs and Feynman self-check UI in shared components so study pages supply context without duplicating the explanation flow.
- Keep image preparation in a shared browser-safe utility so every material-ingestion page sends consistently resized photos.
