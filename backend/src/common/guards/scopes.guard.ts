import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SCOPES_KEY } from '../decorators/scopes.decorator';

function scopeMatches(held: Set<string>, required: string): boolean {
  if (held.has('*')) return true;
  if (held.has(required)) return true;
  const ns = required.split(':')[0];
  if (ns && held.has(`${ns}:*`)) return true;
  return false;
}

@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(SCOPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredScopes?.length) return true;

    const { user } = context.switchToHttp().getRequest();
    // Scopes only apply to API key auth; JWT users bypass scope checks
    if (!user?.apiKey) return true;

    const heldScopes = new Set<string>(user.apiKey.scopes ?? []);
    return requiredScopes.every((required) => scopeMatches(heldScopes, required));
  }
}
