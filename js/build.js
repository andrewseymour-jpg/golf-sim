// the build number, shown in the menu and on the camera details line, so we can tell which version a device runs:
// tools/stamp.py writes it into the page (<meta name="build">), so this file itself never changes with a build and
// stays cached (in a worker or a test, where there is no page, it reads "dev")
export const BUILD = (typeof document !== 'undefined' && document.querySelector('meta[name="build"]') && document.querySelector('meta[name="build"]').getAttribute('content')) || 'dev';
