'use client';

import { useContactState } from '../hooks/useContactState';
import { ContactForm } from './ContactForm';
export function Contact(props: Parameters<typeof useContactState>[0]) {
 const model = useContactState(props);
 return (
    <ContactForm {...model} />
  );
}

