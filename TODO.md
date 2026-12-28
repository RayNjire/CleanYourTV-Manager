# Clean Your TV Manager: work in progress

The Windows desktop app is a preview. It can check computer software, but TV discovery, connections, changes, transfers, backups and recovery are not implemented.

## Next steps

- [ ] Complete the approved workspace reorganization so the Git repository is at the main project folder. A Windows folder lock interrupted the move; the existing checkout and local recovery copy were retained.
- [ ] Review Gathin's supported devices and tools before integrating TV operations, including device-specific limitations.
- [ ] Implement and verify device connection, backup and recovery before enabling TV changes. Test with a TV only when its owner agrees.
- [ ] Implement wallpaper transfers and persistent device settings and image storage.
- [ ] Validate the unsigned Windows installer on a clean computer and address packaging and distribution requirements.
- [ ] Investigate the remaining upstream test failures, including Windows path-length issues, and rerun the appropriate checks.

## Ideas to agree on before implementation

- [ ] Customize the desktop icon and window, remove the menu bar, and review which controls belong in settings.
- [ ] Decide how zoom, the welcome screen and any splash animation should behave, including at smaller window sizes.
