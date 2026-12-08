import { Contact } from './Contact';
import type { ContactIndex, ContactGroup, Rules } from 'blink-addressbook';

export type LookupInput = string | { uri: string;[key: string]: any }

export interface AddressbookState {
    contacts: ContactIndex<Contact>;
    groups: ContactGroup[];
    contactIds: ReadonlySet<string>;
}

export interface AddressbookActions {
    reload: () => void;
    add: (contact: Contact) => Promise<void>;
    delete: (contact: Contact) => Promise<void>;
    update: (contact: Contact) => Promise<void>;
    setGroups: (contactId: string, keys: string[], names?: string[]) => Promise<void>;
    setAvatar:  (contact: Contact, data: string | null, contentType?: string) => Promise<void>;
    reset: () => void;
}

export interface AddressbookRef extends AddressbookActions {
    reset: () => void;
    addressbook: AddressbookState;
    withReason: <T>(reason: string, fn: () => T) => T;
    wantsStereo: (uri: string) => boolean;
    adoptsDisplayName: (contact: any, displayName: string, senderUri: string) => boolean;
}

export interface AddressbookContextValue {
    addressbook: AddressbookState;
    actions: AddressbookActions;
    lookup: (input: LookupInput) => Contact;
    wantsStereo: (uri: string) => boolean;
    rules: Rules;
    onError: (callback: (err: any) => void) => (() => void);
}

