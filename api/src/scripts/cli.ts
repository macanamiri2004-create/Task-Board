export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// why: a password on argv ends up in shell history and the process list, so it is refused outright
export function refusePasswordArg(envName: string): void {
  if (process.argv.some((a) => a === '--password' || a.startsWith('--password='))) {
    fail(`Refusing --password: set ${envName} or type it at the prompt`);
  }
}

function promptHidden(label: string): Promise<string> {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let typed = '';
    const onData = (chunk: string): void => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          resolve(typed);
          return;
        }
        if (ch === '\u0003') {
          stdout.write('\n');
          process.exit(130);
        }
        typed = ch === '\u007f' || ch === '\b' ? typed.slice(0, -1) : typed + ch;
      }
    };
    stdin.on('data', onData);
  });
}

/** Reads a password from the named env var, or asks twice at a hidden prompt. */
export async function readPassword(envName: string): Promise<string> {
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv;
  if (!process.stdin.isTTY) fail(`No TTY: set ${envName} to provide the password`);
  const first = await promptHidden('Password: ');
  const second = await promptHidden('Repeat password: ');
  if (first !== second) fail('Passwords do not match');
  return first;
}
