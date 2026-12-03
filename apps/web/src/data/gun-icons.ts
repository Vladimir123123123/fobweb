import catalog from "./catalog.json";

const icons: Record<string, string> = {};
for (const gun of [...catalog.weapons, ...catalog.sidearms]) {
  if (gun.name && gun.icon && /^[a-z0-9_]+\.webp$/.test(gun.icon)) icons[gun.name.toLowerCase()] = gun.icon;
}

export default icons;
