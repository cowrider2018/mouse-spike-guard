# Developing mouse-spike-guard

This file is for whoever maintains the package. It explains how the repository is laid out, how to check a change before committing it, and how to put a new version on npm.

## Getting set up

After cloning, run `npm install` once. Every task after that goes through an npm script, so you need nothing installed globally apart from Node.js. The package is built and tested with Node.js 22.

## How the repository is laid out

The source lives in `src/`, and each file there is one layer of the package. `core.ts` holds the two checks that decide whether a movement is fake. It knows nothing about browsers, which is what makes it easy to test and to port to other languages. `view.ts` reads the page's size, the one thing the checks need from the browser, and works out the speed check's limits from it. `guard.ts` puts the rule in front of the page's mouse events, while `lock.ts` asks for raw input, for a single lock or, with the `rawInput` setting, for every lock on the page. `index.ts` gathers all of this into the public API, and `auto.ts` exports the same API but also installs a guard as soon as it loads.

`scripts/build.mjs` turns the source into the JavaScript files in `dist/`, and `tsc` then writes the type declarations next to them. Unlike most packages, this one commits `dist/` to git. That is because many people will download a single file from GitHub rather than install from npm, so the built files have to be in the repository and up to date.

The tests in `tests/` cover each layer separately. In addition, `dist.test.ts` loads the built files the way a web page would, so a broken build makes the tests fail as well.

## Checking a change

Run `npm run check` before every commit. It rebuilds `dist/`, type-checks everything and then runs the tests. Because it rebuilds `dist/`, a change to `src/` also changes files in `dist/`, and both belong in the same commit.

The tests can only use synthetic events, because the real browser glitch cannot be triggered on demand. So after you change the guard, also open `examples/index.html` in a browser and try it by hand. Click to lock the mouse, press J to inject a fake jump, and press G to switch the guard off and compare.

## Commit messages

A commit title takes the form `<type>: <title>`, where the type is one of `feat`, `fix`, `refactor`, `chore` or `docs`. If the commit has a body, each line of it starts with `- `. Commit each change as soon as it is finished and checked, instead of letting several changes pile up into one commit.

## Releasing a new version

A release takes three commands, and the first one does most of the work. Before you start, make sure everything is committed and that `npm run check` passes. It is much easier to fix a failing test now than halfway through a release.

### 1. Decide which number goes up

A version has three parts, major.minor.patch. Which one you raise depends on what the people who already use the package will notice.

- Raise **patch** for a fix that changes nothing anyone relies on. For example, a fake jump that used to slip through is now caught.
- Raise **minor** when you add something and every existing use keeps working, such as a new option.
- Raise **major** when an existing use stops working. That happens when an option is renamed, for instance, or when a default changes enough to alter how games behave.

While the version still starts with 0, npm treats a minor bump as breaking. Someone who installed `^0.1.0` receives 0.1.x updates automatically, but never 0.2.0. So during 0.x, put breaking changes in a minor release and everything else in a patch. Once the API has settled, release 1.0.0, and from then on the usual rules above apply.

### 2. Bump the version

```sh
npm version patch     # or: npm version minor, npm version major
```

This single command does several things in order:

1. It writes the new version into `package.json` and `package-lock.json`.
2. It rebuilds `dist/`, because the first line of each built file carries the version.
3. It commits all of this as `chore: release vX.Y.Z`. The title format comes from `.npmrc`.
4. It tags that commit `vX.Y.Z`.

npm refuses to do any of this while the working tree has uncommitted changes. If that happens, commit or stash them, then run the command again.

### 3. Publish to npm

```sh
npm publish
```

Before it uploads anything, npm runs `npm run check` once more and stops if anything fails. After that it asks you to confirm with two-factor authentication, either in the browser or with a code. If npm says you are not logged in, run `npm login` first, and check the result with `npm whoami`.

### 4. Push the commit and the tag

```sh
git push --follow-tags
```

You push after publishing, so that nothing reaches GitHub until npm has accepted the release. The `--follow-tags` flag sends the new tag along with the commit, which a plain `git push` would leave behind.

### 5. Check that it arrived

The new version should appear on https://www.npmjs.com/package/mouse-spike-guard within a minute or so. The CDN link in the README has no version number in it, so jsDelivr may keep serving the previous file for a while. The purge tool at https://www.jsdelivr.com/tools/purge makes it fetch the new one straight away.

## When a release goes wrong

If `npm publish` stops before uploading, nothing has left your machine yet. When the cause was the login or the two-factor prompt, simply run `npm publish` again. When a check failed instead, remove the release commit and its tag, fix the problem, and start the release again from step 2:

```sh
git tag -d vX.Y.Z
git reset --hard HEAD~1     # drops only the release commit npm version just made
```

Once a version has been published, its number can never be used again, even after you unpublish it. If a published version turns out to be broken, release a fixed patch straight away. Then mark the broken version so that anyone who installs it gets a warning:

```sh
npm deprecate mouse-spike-guard@X.Y.Z "Broken: please use X.Y.Z+1 or later"
```

`npm unpublish` is possible only within 72 hours of publishing, and only while no other package depends on that version. A deprecation plus a fixed patch is almost always the better choice.
