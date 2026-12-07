import { createFileRoute } from '@tanstack/react-router';
import { Login } from '@/components/auth/Login';
export const Route = createFileRoute('/')({ head: () => ({ meta: [{ title: 'PMS | Clinical Staff Access' }, { name: 'description', content: 'Sign in to PMS for clinical patient monitoring and staff access.' }, { property: 'og:title', content: 'PMS | Clinical Staff Access' }, { property: 'og:description', content: 'Clinical patient monitoring for authorized staff.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: Login });
