const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const direct = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).dependencies;
const output = path.join(root, 'docs', 'direitos-autoriais');
const notices = path.join(output, 'licencas', 'npm');
fs.mkdirSync(notices, { recursive: true });
const packages = [];
for (const [location, locked] of Object.entries(lock.packages || {}).sort()) {
    if (!location) continue;
    const directory = path.join(root, location);
    const pkg = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
    if (pkg.version !== locked.version) throw new Error(`Versão instalada diverge do lock: ${pkg.name}`);
    const files = fs.readdirSync(directory).filter(name => /^(licen[sc]e|copying|notice|copyright)(\.|$)/i.test(name));
    if (!files.length || !(pkg.license || locked.license)) throw new Error(`Licença pendente: ${pkg.name}`);
    const copied = files.filter(name => fs.statSync(path.join(directory, name)).isFile()).map(name => {
        const contents = fs.readFileSync(path.join(directory, name));
        const relative = `licencas/npm/${pkg.name.replaceAll('/', '__')}@${pkg.version}/${name}`;
        const destination = path.join(output, relative);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.writeFileSync(destination, contents);
        return { file: relative, sha256: crypto.createHash('sha256').update(contents).digest('hex') };
    });
    packages.push({ name: pkg.name, version: pkg.version, direct: Boolean(direct[pkg.name]), licenseDeclared: pkg.license || locked.license, notices: copied });
}
fs.writeFileSync(path.join(output, 'dependencias.json'), JSON.stringify({
    schemaVersion: 1,
    packageLockSha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'package-lock.json'))).digest('hex'),
    scope: 'Pacotes diretos e transitivos do package-lock.json; textos copiados sem alterações dos pacotes instalados. Não é uma auditoria de segurança ou de procedência dos pacotes.',
    packages,
}, null, 2) + '\n');
console.log(`${packages.length} dependências inventariadas; avisos de licença preservados.`);
