const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const hash = contents => crypto.createHash('sha256').update(contents).digest('hex');
const privateRoot = path.join(root, '.autoria-local');
fs.mkdirSync(path.join(privateRoot, 'contratos'), { recursive: true });
fs.mkdirSync(path.join(privateRoot, 'originais-recebidos'), { recursive: true });
const destination = fs.mkdtempSync(path.join(privateRoot, 'snapshot-'));
const sourceDirectory = path.join(destination, 'arquivos');
fs.mkdirSync(sourceDirectory);
// Inclui arquivos versionados e novos não ignorados, sem copiar .git, credenciais ou backups.
const files = git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
const manifest = [];
for (const file of [...new Set(files)].sort()) {
    if (file.split('/').some(part => /^\.env(?:\.|$)/i.test(part) && part !== '.env.example') || /\.(pem|key|p12|pfx)$/i.test(file) || file.startsWith('.autoria-local/')) continue;
    const source = path.resolve(root, file);
    if (!source.startsWith(root + path.sep)) throw new Error('Arquivo fora do projeto');
    if (!fs.existsSync(source) || !fs.lstatSync(source).isFile()) continue;
    const contents = fs.readFileSync(source);
    const target = path.join(sourceDirectory, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
    manifest.push({ file, bytes: contents.length, sha256: hash(contents) });
}
const bundle = path.join(destination, 'historico.bundle');
git(['bundle', 'create', bundle, '--all']);
git(['bundle', 'verify', bundle]);
fs.writeFileSync(path.join(destination, 'historico.txt'), git(['log', '--all', '--date=iso-strict', '--format=%H%nAuthor: %an <%ae>%nAuthorDate: %aI%nCommitterDate: %cI%nSubject: %s%n']));
fs.writeFileSync(path.join(destination, 'estado-git.txt'), git(['status', '--short']));
fs.writeFileSync(path.join(destination, 'manifesto.json'), JSON.stringify({
    createdAt: new Date().toISOString(),
    head: git(['rev-parse', 'HEAD']).trim(),
    bundleSha256: hash(fs.readFileSync(bundle)),
    note: 'Data do computador e hashes não são carimbo de tempo independente nem certificação jurídica. A cópia de trabalho inclui alterações ainda sem commit. O bundle preserva todos os objetos alcançáveis pelas referências Git; pode conter dados históricos sensíveis. Guardar em local privado.',
    files: manifest,
}, null, 2) + '\n');
console.log(`Snapshot privado: ${path.relative(root, destination)} (${manifest.length} arquivos).`);
