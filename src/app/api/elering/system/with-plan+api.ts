import { proxyElering } from '@/lib/proxy';

export function GET(request: Request) {
  return proxyElering(request, 'system/with-plan');
}
