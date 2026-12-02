export function gameAsset(path){
  const relative=path.replace(/^\.\//,'');
  return globalThis.afterburnGameAssets?.[relative]??new URL(relative,import.meta.url).href;
}
