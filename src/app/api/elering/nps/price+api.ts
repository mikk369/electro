import { proxyElering } from '@/lib/proxy';

export function GET(request: Request) {
  return proxyElering(request, 'nps/price');
}
