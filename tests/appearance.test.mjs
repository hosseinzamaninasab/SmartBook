import assert from 'node:assert/strict';
import {test} from 'node:test';
import {appearanceSettings,darkAppearance,palettes,colorModes} from '../app/appearance.mjs';
test('appearance migrates legacy light and dark mode and honors explicit system selection',()=>{
  assert.deepEqual(appearanceSettings(null,true),{palette:'emerald',mode:'dark'});
  assert.deepEqual(appearanceSettings(null,false),{palette:'emerald',mode:'light'});
  assert.deepEqual(appearanceSettings(null),{palette:'emerald',mode:'system'});
  assert.deepEqual(appearanceSettings({palette:'neon',mode:'system'},true),{palette:'neon',mode:'system'});
  assert.deepEqual(appearanceSettings({palette:'invalid',mode:'anything'}),{palette:'emerald',mode:'system'});
  for(const palette of palettes)for(const mode of colorModes) {
    const settings=appearanceSettings({palette,mode});
    assert.equal(settings.palette,palette);
    assert.equal(darkAppearance(settings,false),mode==='dark');
    assert.equal(darkAppearance(settings,true),mode!=='light');
  }
});
