import { Contact } from '../types/Contact';

export interface AbuseReportDetails {
    reason: string;
    sipCallId?: string;
    roomId?: string;
    reportedUser?: Contact;
}

export interface ClientInfo {
    originAgent?: string;
    originDeviceId?: string;
}

interface TestNumber {
    uri?: string;
    name?: string;
    tags?: string | string[];
}

interface AbuseConfig {
    testNumbers?: TestNumber[];
    defaultGuestDomain?: string;
}

export const ABUSE_REASONS: Record<string, string> = {
    harassment: 'Harassment or bullying',
    inappropriate: 'Inappropriate behavior',
    threats: 'Threats or intimidation',
    spam: 'Spam or scam',
    impersonation: 'Impersonation',
    other: 'Other'
};

const formatUtc = (date: Date): string =>
    date.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');

const describeContact = (contact: Contact): Array<[string, string | undefined]> => {
    const uris = contact.uris ?? [];
    const defaultUri = contact.defaultUri?.uri ?? uris[0]?.uri;
    const others = uris.map((u) => u.uri).filter((u) => u && u !== defaultUri);

    return [
        ['Reported user', defaultUri],
        ['Other addresses', others.length ? others.join(', ') : undefined],
        ['Name in contacts', contact.name && contact.name !== defaultUri ? contact.name : undefined],
        ['Contact ID', contact.id]
    ];
};

const quote = (text: string): string =>
    text
        .trim()
        .split(/\r?\n/)
        .map((line) => `> ${line}`)
        .join('\n');

const hasTag = (t: TestNumber, tag: string): boolean =>
    Array.isArray(t.tags)
        ? t.tags.includes(tag)
        : String(t.tags || '').split(',').map((s) => s.trim()).includes(tag);

const testNumbersOf = (config: AbuseConfig): TestNumber[] =>
    Array.isArray(config.testNumbers) ? config.testNumbers.filter((t) => t?.uri) : [];

export const getSupportUri = (config: AbuseConfig): string | undefined =>
    testNumbersOf(config).find((t) => hasTag(t, 'support'))?.uri;

const user = (u: string) => u.split('@')[0].toLowerCase();

export const canReportUri = (
    uri: string | undefined,
    ownId: string | undefined,
    config: AbuseConfig
): boolean => {
    const target = uri?.toLowerCase();
    if (!target || !getSupportUri(config)) return false;

    if (ownId && target === ownId.toLowerCase()) return false;

    if (testNumbersOf(config).some((t) => user(t.uri!) === user(target))) return false;

    if (config.defaultGuestDomain && target.endsWith(`@${config.defaultGuestDomain.toLowerCase()}`)) {
        return false;
    }

    return true;
};

export const buildAbuseReport = (
    content: string,
    details: AbuseReportDetails,
    client: ClientInfo = {}
): string => {
    const reason = ABUSE_REASONS[details.reason] ?? details.reason;

    const report = [
        ['Reason', reason],
        ...(details.reportedUser ? describeContact(details.reportedUser) : []),
        ['Call ID', details.sipCallId],
        ['Room', details.roomId],
        ['Sent', formatUtc(new Date())]
    ];

    const technical = [
        ['Client', client.originAgent],
        ['Device ID', client.originDeviceId]
    ];

    const fields = (rows: Array<Array<string | undefined>>): string[] =>
        rows
            .filter(([, value]) => !!value)
            .map(([label, value]) => `${label}: ${value}`);

    return [
        'ABUSE REPORT',
        '',
        ...fields(report),
        '',
        ...fields(technical),
        '',
        'Description:',
        quote(content)
    ].join('\n');
};

