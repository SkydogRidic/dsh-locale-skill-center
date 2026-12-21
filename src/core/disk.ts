import { lstat, mkdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { randomId } from './hash.ts'

export function pathCompareKey(value: string): string {
  const resolved = resolve(value)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

export function pathsEqual(a: string, b: string): boolean {
  return pathCompareKey(a) === pathCompareKey(b)
}

export function isPathInside(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child))
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

export function isInsideAsar(path: string): boolean {
  return path.toLowerCase().split(/[\\/]+/u).includes('app.asar')
}

export async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

export async function isRegularFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

export async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

export async function realPathOrSelf(path: string): Promise<string> {
  try {
    return await realpath(path)
  } catch {
    return resolve(path)
  }
}

export async function isLinkedPath(path: string): Promise<boolean> {
  try {
    const resolved = await realpath(path)
    return pathCompareKey(resolved) !== pathCompareKey(path)
  } catch {
    return false
  }
}

export async function atomicWriteText(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temp = join(dirname(path), `.lsc-tmp-${process.pid}-${randomId()}`)
  try {
    await writeFile(temp, text, 'utf8')
    await rename(temp, path)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    throw error
  }
}

export async function readTextBounded(path: string, maxBytes: number): Promise<string> {
  const info = await stat(path)
  if (info.size > maxBytes) {
    const error = new Error(`file is too large (${info.size} bytes; limit ${maxBytes})`) as NodeJS.ErrnoException
    error.code = 'FILE_TOO_LARGE'
    throw error
  }
  return readFile(path, 'utf8')
}

export async function movePath(source: string, destination: string): Promise<void> {
  await mkdir(dirname(destination), { recursive: true })
  try {
    await rename(source, destination)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'EXDEV') throw error
    const { cp } = await import('node:fs/promises')
    await cp(source, destination, { recursive: true, errorOnExist: true, force: false })
    await rm(source, { recursive: true, force: true })
  }
}

export function safeFileName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '_')
}
