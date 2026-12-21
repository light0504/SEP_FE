const {withAndroidManifest, withMainApplication, withDangerousMod} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
module.exports = config => {
  config = withAndroidManifest(config, c => {
    const manifest = c.modResults.manifest;
    const app = manifest.application[0];
    const peer = 'vn.fbus.driver';
    manifest.queries ||= [];
    if (!manifest.queries.some(q => q.package?.some(p => p.$['android:name'] === peer))) manifest.queries.push({package: [{$: {'android:name': peer}}]});
    app.provider ||= [];
    if (!app.provider.some(p => p.$['android:name'] === '.CompanionProvider')) app.provider.push({$: {'android:name': '.CompanionProvider', 'android:authorities': 'vn.fbus.gps.companion', 'android:exported': 'true'}});
    return c;
  });
  config = withMainApplication(config, c => {
    if (!c.modResults.contents.includes('add(CompanionPackage())')) {
      const marker = 'PackageList(this).packages.apply {';
      if (!c.modResults.contents.includes(marker)) throw Error('Cannot register CompanionPackage');
      c.modResults.contents = c.modResults.contents.replace(marker, marker + '\n          add(CompanionPackage())');
    }
    return c;
  });
  return withDangerousMod(config, ['android', async c => {
    const target = path.join(c.modRequest.platformProjectRoot, 'app/src/main/java/vn/fbus/gps');
    fs.mkdirSync(target, {recursive:true});
    for (const file of fs.readdirSync(path.join(__dirname,'native'))) fs.copyFileSync(path.join(__dirname,'native',file),path.join(target,file));
    return c;
  }]);
};
