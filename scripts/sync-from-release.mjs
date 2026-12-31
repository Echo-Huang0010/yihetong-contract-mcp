#!/usr/bin/env node
/**
 * Single-source sync script for yihetong-contract-mcp.
 * Syncs runtime, multi-host plugin manifests, skills, and reference docs
 * directly from the formal shipped yihetong-contract.zip release artifact
 * without diverging from upstream code or committing node_modules/.
 */

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

const DEFAULT_ZIP = 'D:\\AgentRuntime\\projects\\yihetong\\tasks\\v210-phase1-20261226\\output\\release-v210-final\\contract-plugin\\yihetong-contract.zip'
const DEFAULT_CLAUSE_IMG = 'D:\\AgentRuntime\\projects\\yihetong\\repos\\yihetong-contract\\docs\\assets\\articles\\08-ai-clause-diff-visual.jpg'

const DIRECT_RUNTIME_DEPS = ['@modelcontextprotocol/server', 'yaml', 'zod']

const SYNCED_DIRS = [
  '.agents',
  '.claude-plugin',
  '.codebuddy-plugin',
  '.codex-plugin',
  '.zcode-plugin',
  'bin',
  'runtime',
  'skills',
]

const SYNCED_ROOT_FILES = [
  '.mcp.json',
  'LICENSES.md',
  'SUPPORT_MATRIX.md',
  'WORKBUDDY_UAT.md',
  'remote-mcp.example.json',
]

function parseArgs(argv) {
  const args = { zip: DEFAULT_ZIP, checkOnly: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--zip' && argv[i + 1]) {
      args.zip = path.resolve(argv[++i])
    } else if (argv[i] === '--check') {
      args.checkOnly = true
    }
  }
  return args
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex')
}

function walkFiles(dir, relBase = dir, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, relBase, out)
    } else if (entry.isFile()) {
      out.push({
        full,
        rel: path.relative(relBase, full).replace(/\\/g, '/'),
      })
    }
  }
  return out
}

function copyFilteredDir(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true })
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue
    const src = path.join(srcDir, entry.name)
    const dst = path.join(dstDir, entry.name)
    if (entry.isDirectory()) {
      copyFilteredDir(src, dst)
    } else if (entry.isFile()) {
      copyFileSync(src, dst)
    }
  }
}

function extractZipToTemp(zipPath) {
  const tmpDir = path.join(os.tmpdir(), `yht-mcp-sync-${Date.now()}`)
  mkdirSync(tmpDir, { recursive: true })
  const psScript = [
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `[System.IO.Compression.ZipFile]::ExtractToDirectory('${zipPath.replace(/'/g, "''")}', '${tmpDir.replace(/'/g, "''")}')`,
  ].join('; ')
  const res = spawnSync('pwsh', ['-NoProfile', '-Command', psScript], { encoding: 'utf8' })
  if (res.status !== 0) {
    throw new Error(`Failed to extract zip: ${res.stderr || res.stdout}`)
  }
  return tmpDir
}

function syncFromZip(zipPath) {
  if (!existsSync(zipPath)) {
    throw new Error(`Source release zip not found: ${zipPath}`)
  }
  const zipSha256 = sha256File(zipPath)
  const zipBytes = statSync(zipPath).size
  const tmpDir = extractZipToTemp(zipPath)

  try {
    // Read exact pinned direct dependency versions from vendored node_modules
    const deps = {}
    for (const pkgName of DIRECT_RUNTIME_DEPS) {
      const pkgJsonPath = path.join(tmpDir, 'runtime', 'node_modules', ...pkgName.split('/'), 'package.json')
      if (!existsSync(pkgJsonPath)) {
        throw new Error(`Missing expected dependency in release zip: ${pkgName}`)
      }
      const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
      deps[pkgName] = pkgJson.version
    }

    // Clean and resync managed directories
    for (const dirName of SYNCED_DIRS) {
      const src = path.join(tmpDir, dirName)
      const dst = path.join(REPO_ROOT, dirName)
      if (!existsSync(src)) {
        throw new Error(`Missing expected directory in release zip: ${dirName}`)
      }
      rmSync(dst, { recursive: true, force: true })
      copyFilteredDir(src, dst)
    }

    // Copy managed root files
    for (const fileName of SYNCED_ROOT_FILES) {
      const src = path.join(tmpDir, fileName)
      if (!existsSync(src)) {
        throw new Error(`Missing expected file in release zip: ${fileName}`)
      }
      copyFileSync(src, path.join(REPO_ROOT, fileName))
    }

    // Enrich runtime/package.json with pinned dependencies so `cd runtime && npm install` works from Git
    const runtimePkgPath = path.join(REPO_ROOT, 'runtime', 'package.json')
    const runtimePkg = JSON.parse(readFileSync(runtimePkgPath, 'utf8'))
    runtimePkg.dependencies = deps
    writeFileSync(runtimePkgPath, `${JSON.stringify(runtimePkg, null, 2)}\n`, 'utf8')

    // Copy clean clause-diff visual if present
    if (existsSync(DEFAULT_CLAUSE_IMG)) {
      const assetsDir = path.join(REPO_ROOT, 'docs', 'assets')
      mkdirSync(assetsDir, { recursive: true })
      copyFileSync(DEFAULT_CLAUSE_IMG, path.join(assetsDir, 'ai-clause-diff.jpg'))
    }

    // Record upstream provenance manifest
    const pluginPkg = JSON.parse(readFileSync(path.join(REPO_ROOT, '.claude-plugin', 'plugin.json'), 'utf8'))
    const syncedFiles = []
    for (const dirName of SYNCED_DIRS) {
      for (const f of walkFiles(path.join(REPO_ROOT, dirName), REPO_ROOT)) {
        syncedFiles.push({ path: f.rel, sha256: sha256File(f.full) })
      }
    }
    for (const fileName of SYNCED_ROOT_FILES) {
      const full = path.join(REPO_ROOT, fileName)
      syncedFiles.push({ path: fileName, sha256: sha256File(full) })
    }
    syncedFiles.sort((a, b) => a.path.localeCompare(b.path))

    const provenance = {
      schemaVersion: 'yht-mcp-repo-sync/v1',
      pluginVersion: pluginPkg.version,
      mcpBaseline: 'yht-mcp-baseline/v1',
      upstreamReleaseZip: {
        filename: path.basename(zipPath),
        bytes: zipBytes,
        sha256: zipSha256,
        officialDownloadUrl: 'https://yeeco.oss-cn-chengdu.aliyuncs.com/open-source/contract-pro/releases/2.1.0/yihetong-contract.zip',
      },
      runtimeDependencies: deps,
      syncedFileCount: syncedFiles.length,
      syncedFiles,
    }
    writeFileSync(path.join(REPO_ROOT, 'UPSTREAM_SYNC.json'), `${JSON.stringify(provenance, null, 2)}\n`, 'utf8')
    console.log(`[SYNC OK] plugin=${pluginPkg.version} zipSha256=${zipSha256} files=${syncedFiles.length}`)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
}

function runHygieneCheck() {
  const errors = []

  // 1. Validate all JSON files
  const jsonFiles = walkFiles(REPO_ROOT).filter((f) => f.rel.endsWith('.json'))
  for (const f of jsonFiles) {
    try {
      JSON.parse(readFileSync(f.full, 'utf8'))
    } catch (e) {
      errors.push(`Invalid JSON in ${f.rel}: ${e.message}`)
    }
  }

  // 2. Syntax-check all runtime .mjs files
  const mjsFiles = walkFiles(path.join(REPO_ROOT, 'runtime'), REPO_ROOT).filter((f) => f.rel.endsWith('.mjs'))
  for (const f of mjsFiles) {
    const res = spawnSync(process.execPath, ['--check', f.full], { encoding: 'utf8' })
    if (res.status !== 0) {
      errors.push(`Syntax error in ${f.rel}: ${res.stderr.trim()}`)
    }
  }

  // 3. Check zero secrets, zero internal IPs, and zero commercial pricing in public docs/READMEs
  const secretPatterns = [
    { name: 'hardcoded secret/token', re: /\b(?:sk-[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|LTAI[A-Za-z0-9]{12,})\b/ },
    { name: 'private LAN IP', re: /\b(?:192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b/ },
    { name: 'raw mainland mobile', re: /(?<![0-9A-Za-z_])1[3-9]\d{9}(?![0-9A-Za-z_])/ },
  ]
  const pricePatterns = [
    { name: 'currency price symbol', re: /[¥￥]\s*\d+/ },
    { name: 'unit price phrasing', re: /\d+(?:\.\d+)?\s*元\s*\/\s*(?:份|年|套|次)/ },
    { name: 'commercial price number', re: /(?:¥|￥|RMB|CNY)\s*(?:9\.9|300|980|2,?280|3,?980|1\.38)/i },
  ]

  const allFiles = walkFiles(REPO_ROOT).filter((f) => !f.rel.startsWith('scripts/'))
  for (const f of allFiles) {
    if (!/\.(md|json|mjs|yaml|yml|txt|cmd)$/i.test(f.rel)) continue
    const content = readFileSync(f.full, 'utf8')
    for (const p of secretPatterns) {
      const m = content.match(p.re)
      if (m) {
        // Ignore well-known demo account 18888888888 if ever referenced, though prefer avoiding it
        if (p.name === 'raw mainland mobile' && m[0] === '18888888888') continue
        errors.push(`Hygiene violation (${p.name}) in ${f.rel}: ${m[0]}`)
      }
    }
    if (f.rel.endsWith('.md') || f.rel.endsWith('plugin.json')) {
      for (const p of pricePatterns) {
        const m = content.match(p.re)
        if (m) {
          errors.push(`Zero-pricing rule violation (${p.name}) in ${f.rel}: ${m[0]}`)
        }
      }
    }
  }

  // 4. Verify all local relative image links in README.md & README.en.md exist on disk
  for (const readme of ['README.md', 'README.en.md']) {
    const full = path.join(REPO_ROOT, readme)
    if (!existsSync(full)) continue
    const txt = readFileSync(full, 'utf8')
    const imgRegex = /(?:!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src="([^"]+)")/g
    let match
    while ((match = imgRegex.exec(txt)) !== null) {
      const target = match[1] || match[2]
      if (!target || /^https?:\/\//i.test(target)) continue
      const resolved = path.resolve(REPO_ROOT, target)
      if (!existsSync(resolved)) {
        errors.push(`Broken local image in ${readme}: ${target}`)
      }
    }
  }

  // 5. Verify no node_modules directory exists inside tracked repo
  if (existsSync(path.join(REPO_ROOT, 'runtime', 'node_modules'))) {
    console.warn('[WARN] runtime/node_modules exists locally (must remain in .gitignore)')
  }

  if (errors.length > 0) {
    console.error('[HYGIENE FAIL]')
    for (const err of errors) console.error(`  - ${err}`)
    process.exit(1)
  }
  console.log(`[HYGIENE PASS] json=${jsonFiles.length} mjs=${mjsFiles.length} scanned=${allFiles.length}`)
}

const args = parseArgs(process.argv.slice(2))
if (!args.checkOnly) {
  syncFromZip(args.zip)
}
runHygieneCheck()
