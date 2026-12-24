# acme-commander

Twin-panel file manager.

[Not using LLMs](./CONTRIBUTING.md) and, where possible, trying to avoid dependencies that started to use LLMs.

![screenshot from 2017-10-29 16-32-37](https://user-images.githubusercontent.com/20999066/32144815-0734201e-bcc7-11e7-86c8-a990a9e7ff1e.png)

The version in npm is outdated, think Ubuntu 18.04. Current (2026) development version hasn't been published yet. If you aren't easy to upset with lots of thinks not working yet, try development instructions.

One of my goals is to let you edit the file manager after installing, according to your needs. Like, just turn it off and on again, no complex toolchains. This means I go a long way to avoid requiring any single build step.

To get npm dependencies and UI hot reload to work with Gjs, I [bootstrap](./src/lib/Require.js) a [CommonJS](https://nodejs.org/api/modules.html) `require` function, and [monkey-patch](./src/lib/GtkDom.js) GTK widgets for [Inferno](https://www.infernojs.org/) to believe they're web DOM. This is very hacky and uses a mix of legacy and undocumented APIs. I don't know for how long it will be supported.

I also want to make it easy for distributions to package `acmd` in their repositories at some point. There's a lot of remaining work before I try that.

## Development

Install dependencies, which on [OpenBSD](https://openbsd.org/) 8.0 are [GJS](https://gjs.guide/) 1.88 and [Node.js](https://nodejs.org/en) 24:

```bash
doas pkg_add gjs node
```

Tell Node.js to install global executables in user profile, not system-wide, and get the autocomplete server:

```bash
echo prefix=~/.local >> ~/.npmrc
ln -s ~/.local/bin ~/bin # This line might not be needed on Linux.
npm i -g typescript-language-server
```

Then the usual:

```bash
# clone repo
git clone https://github.com/makepost/acme-commander
cd acme-commander

# install dependencies
npm i

# build GTK typings from GObject introspection
gjs bin/ts-for-gjs.js

# open gjs with hot reload
npm start

# lint all JS files in `bin` and `src`
npm run format

# run tests and see coverage
npm run coverage && xdg-open coverage/index.html
```

[Kate](https://kate-editor.org/) will highlight mistakes and provide autocomplete, as long as you follow JSDoc [@param](http://usejsdoc.org/tags-param.html) and [@type](http://usejsdoc.org/tags-type.html).

## License

[0BSD](LICENSE) public domain equivalent.
