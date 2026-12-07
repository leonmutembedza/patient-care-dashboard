import { createFileRoute } from '@tanstack/react-router';
import { Login } from '@/components/auth/Login';
export const Route = createFileRoute('/auth')({ head: () => ({ meta: [{ title: 'Staff Sign-in | PMS' }, { name: 'description', content: 'Secure staff sign-in for the PMS clinical monitoring workspace.' }, { property: 'og:title', content: 'Staff Sign-in | PMS' }, { property: 'og:description', content: 'Access your clinical patient monitoring workspace.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: Login });
