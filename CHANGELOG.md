# Changelog

## 1.0.0 (2026-12-28)

### Features

- show a waiting screen while the server wakes up ([6c2a98e](https://github.com/Donkey0322/heureuse-heure/commit/6c2a98e315a91851c2d86ff5dd8346edd4a5b3cf))
- give the curtain wavy edges and load it early ([4ce2c24](https://github.com/Donkey0322/heureuse-heure/commit/4ce2c24487830fffd3f69e0025c3a9dc8c68766c))
- show the curtain only while waiting for the server ([3383e9e](https://github.com/Donkey0322/heureuse-heure/commit/3383e9e8f62c645c58a07c3281815336efd092f7))
- check the room code before asking for a nickname ([53f5a98](https://github.com/Donkey0322/heureuse-heure/commit/53f5a983bda6d162ee0cfc539f0a7449ecb28703))
- change pages behind one curtain ([092071d](https://github.com/Donkey0322/heureuse-heure/commit/092071d44c829898f47d1542fc40b2d4ce94f0df))
- let the host fix scores, go home and close the room ([afee2cc](https://github.com/Donkey0322/heureuse-heure/commit/afee2cce2d1fbf4c81e6094b53c3fde1df05a57a))
- add a site icon ([f3b72c8](https://github.com/Donkey0322/heureuse-heure/commit/f3b72c8c03f6fa298b4fee782ad6d6867b8fc980))
- give each room its own host address ([1081baa](https://github.com/Donkey0322/heureuse-heure/commit/1081baa086e20368d4fa2807f1faf9de64320db3))
- illustrate waiting, errors and results, and calm short network losses ([286c446](https://github.com/Donkey0322/heureuse-heure/commit/286c4463c1ee3a3eb8f282763b0acd89d0ed6c81))
- redesign the screens and let players skip again ([749366a](https://github.com/Donkey0322/heureuse-heure/commit/749366a7c5b36ad8927388093540e82a19379b67))
- play Fishbowl with names in three rounds ([c50855b](https://github.com/Donkey0322/heureuse-heure/commit/c50855b2d880b6819a2834e26d63823ddc2bbbee))
- prepare staging and production deployments ([012f3e3](https://github.com/Donkey0322/heureuse-heure/commit/012f3e3078aa943c749b1af2dd225f72b20bc8f7))
- keep Fishbowl running when one of two servers dies (F3) ([eb2c224](https://github.com/Donkey0322/heureuse-heure/commit/eb2c22458d9afc8b709b1bf645e920b5e8aee849))
- play Fishbowl turns from start to finish (F2) ([bdc5b51](https://github.com/Donkey0322/heureuse-heure/commit/bdc5b5101e14a7f9b0633b6ad39602ee0eaae8ca))
- form teams and collect prompts for Fishbowl (F1) ([d1b4dea](https://github.com/Donkey0322/heureuse-heure/commit/d1b4dea01b8b1febc06ef20a1a21176495438ace))
- open and join Fishbowl rooms by PIN and QR (F0) ([a34ce16](https://github.com/Donkey0322/heureuse-heure/commit/a34ce1642cb97b3e99076a790d1e9312a283d768))
- add Fishbowl rules, transactional server core and Oxlint ([3b28012](https://github.com/Donkey0322/heureuse-heure/commit/3b2801224ded6d423866e78e7553b46b428e772d))
- add reproducible baseline and plan Fishbowl-first release ([c66b52b](https://github.com/Donkey0322/heureuse-heure/commit/c66b52b2f7bd8f30bd08dede39d623ce55d0fbe8))
- restructure asset categories and add project documentation ([9d41489](https://github.com/Donkey0322/heureuse-heure/commit/9d414890b38f7377d32798a5299257cf8facdb30))
- create random image lists ([2b937ec](https://github.com/Donkey0322/heureuse-heure/commit/2b937ec91c57b96b1cfa66ab9c807335b88422ae))

### Fixes

- limit the live database disk to 1 GB ([6d96a4a](https://github.com/Donkey0322/heureuse-heure/commit/6d96a4a7ab682d9d0d5ea0f1966c3f93ca56f036))
- limit the wait for the database and log every start step ([bc87f42](https://github.com/Donkey0322/heureuse-heure/commit/bc87f423ff2e4ad736682334c5bcc317df5215c3))
- centre the arrows under the names in the bowl ([b2fb3c3](https://github.com/Donkey0322/heureuse-heure/commit/b2fb3c3754ef26109813c28051e3817d4ab60241))
- keep the API running when the database closes its connections ([d05fab2](https://github.com/Donkey0322/heureuse-heure/commit/d05fab2b814d371428bff79e8ad10479857cb025))
- recognise addresses that Cloudflare refuses in the deployment check ([bdd09da](https://github.com/Donkey0322/heureuse-heure/commit/bdd09da044a48ecfd6873c0844dea03f11f4db84))
- adjust style ([d4489ad](https://github.com/Donkey0322/heureuse-heure/commit/d4489ad8978ef70435e1e799d39ce399136bf505))
- add images ([ef10d97](https://github.com/Donkey0322/heureuse-heure/commit/ef10d9719dab0ea5e7405f168e79f2687c78617c))
