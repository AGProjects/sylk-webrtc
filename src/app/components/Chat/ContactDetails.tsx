import React, { useState, useEffect, useMemo, forwardRef, useCallback, useImperativeHandle } from 'react';

import { Paper, FormControlLabel, Switch } from '@material-ui/core';
import { Alert, AlertTitle } from '@material-ui/lab';
import { makeStyles, Theme } from '@material-ui/core/styles';

import { Button } from '../../MaterialUIAsBootstrap';
import ContactDeleteModal from '../ContactDeleteModal';
import ContactDetailName from './ContactDetailName';
import ContactDetailUriList from './ContactDetailUriList';
import ContactDetailGroups, { GroupsForm, groupsOf, groupsChanged } from './ContactDetailGroups';

import { useAddressbook, contactWantsStereo } from '../../AddressbookProvider';
import { usePreferences } from '../../PreferencesProvider';
import { uniqueId } from '../../utils';

import { Contact, ContactURI } from '../../types/Contact';

interface ContactDetailsProps {
    contact: Contact;
    editContact: boolean;
    setEdit: (value: boolean) => void;
    onError: (hasError: boolean) => void;
    notificationCenter: any;
    removeChat: any;
}

const useStyles = makeStyles((theme: Theme) => ({
    alertError: {
        backgroundColor: '#f2dede',
        color: '#a94442',
        border: '1px solid #ebccd1',
        borderRadius: '4px',
        padding: '8px 16px',
        fontFamily: 'inherit',
        fontSize: '14px',
        lineHeight: '1.42857143'
    },
    alertTitle: {
        color: '#a94442',
        fontFamily: 'inherit',
        fontSize: '14px'
    },
    stereoPaper: {
        marginTop: 0,
        marginBottom: 20,
        margin: theme.spacing(1),
        padding: theme.spacing(1, 2)
    },
    stereo: {
        '& .MuiTypography-root': { fontFamily: 'inherit', fontSize: '14px' }
    },
    stereoNote: {
        color: '#777',
        fontSize: '12px',
        paddingBottom: theme.spacing(0.5)
    },
    stereoValue: {
        fontFamily: 'inherit',
        fontSize: '14px',
        padding: theme.spacing(0.5, 0)
    }
}));

type AddressbookContext = ReturnType<typeof useAddressbook>;

const ContactDetails = forwardRef<{ save: () => Promise<boolean> }, ContactDetailsProps>(
    ({ contact, editContact, setEdit, onError, notificationCenter, removeChat}, ref) => {
        const initFormContact = (contact: Contact) => {
            const uris = [...(contact.uris ?? [])];
            if (!uris.length || uris[uris.length - 1].uri !== '') {
                uris.push({ uri: '', id: uniqueId(), default: false, type: 'SIP' });
            }
            return { ...contact, uris };
        };

        const [formContact, setFormContact] = useState(() => initFormContact(contact));
        const [error, setError] = useState(null);
        const [showDeleteModel, setShowDeleteModel] = useState(false);
        const { addressbook, actions, onError: onContextError }: AddressbookContext = useAddressbook();
        const { preferences } = usePreferences();

        const savedStereo = contactWantsStereo(contact);
        const [formStereo, setFormStereo] = useState(savedStereo);

        const classes = useStyles();

        const onServer = !contact._isNew && addressbook.contactIds.has(contact.id);
        const savedGroups = useMemo(() => groupsOf(addressbook.groups, contact.id), [addressbook.groups, contact.id]);
        const [formGroups, setFormGroups] = useState<GroupsForm>(savedGroups);

        const handleSave = useCallback(() => {
            const urisToSave = formContact.uris.filter(u => u.uri.trim() !== '');
            if (urisToSave.length === 0) return Promise.resolve(false);

            const normalize = (uris: ContactURI[]) => uris.map(u => ({ uri: u.uri, default: u.default, type: u.type }));
            const urisChanged = JSON.stringify(normalize(urisToSave)) !== JSON.stringify(normalize(contact.uris));
            const nameChanged = formContact.name !== contact.name;
            const groupsDirty = onServer && groupsChanged(formGroups, savedGroups);
            const stereoChanged = Boolean(preferences.enableStereo) && formStereo !== savedStereo;

            if (!urisChanged && !nameChanged && !groupsDirty && !stereoChanged) {
                setError('');
                setFormContact(initFormContact(contact));
                setFormGroups(savedGroups);
                setFormStereo(savedStereo);
                return Promise.resolve(false);
            }
            const attributes = stereoChanged
                ? { ...(contact.attributes || {}), stereo: formStereo ? 'true' : 'false' }
                : contact.attributes;
            const saveContact = (urisChanged || nameChanged || stereoChanged)
                ? actions.update({ ...formContact, uris: urisToSave, attributes })
                : Promise.resolve();
            return saveContact
                .then(() => groupsDirty ? actions.setGroups(contact.id, formGroups.keys, formGroups.newNames) : undefined)
                .then(() => {
                    setError(null);
                    return false;
                })
                .catch((err) => {
                    setError({ id: contact.id, error: err?.message || String(err) });
                    return true;
                });
        }, [formContact, formGroups, savedGroups, onServer, contact, actions, formStereo, savedStereo, preferences.enableStereo]);

        useImperativeHandle(ref, () => ({
            save: handleSave
        }), [handleSave]);

        useEffect(() => {
            const unsubscribe = onContextError((err) => {
                if (err.action === 'delete') {
                    setShowDeleteModel(false);
                    notificationCenter().postDeleteContactFailed(err);
                } else {
                    setError(err);
                }
            });
            return unsubscribe;
        }, [onContextError, notificationCenter]);


        useEffect(() => {
            if (!editContact) {
                setFormGroups(savedGroups);
            }
        }, [savedGroups, editContact]);

        useEffect(() => {
            if (!editContact) {
                setFormStereo(savedStereo);
            }
        }, [savedStereo, editContact]);

        useEffect(() => {
            if (!editContact) {
                setFormContact(prev => {
                    const newForm = initFormContact(contact);
                    return JSON.stringify(newForm) !== JSON.stringify(prev) ? newForm : prev;
                });
            }
        }, [contact, editContact]);

        const onConfirm = () => {
            removeChat(contact, true);

            if (contact._isNew) {
                return;
            }

            actions.delete(contact).
                then(() => {
                    setShowDeleteModel(false);
                })
                .catch((err) => {
                    notificationCenter().postDeleteContactFailed({ error: err });
                    setShowDeleteModel(false);
                })
        };

        return (
            <React.Fragment>
                {error && error.id === contact.id &&
                    <Paper elevation={0} style={{ marginTop: '20px' }}>
                        <Alert severity="error" className={classes.alertError}>
                            <AlertTitle className={classes.alertTitle}>Contact save failed</AlertTitle>
                            {error.error ?? 'Unknown error'}
                        </Alert>
                    </Paper>
                }
                <ContactDetailName
                    contact={contact}
                    formContact={formContact}
                    editContact={editContact}
                    onChange={(name) => setFormContact({ ...formContact, name })}
                    onSubmit={() => { handleSave(); setEdit(false); }}
                />
                <ContactDetailUriList
                    formContact={formContact}
                    editContact={editContact}
                    onChange={setFormContact}
                    onError={onError}
                    onSubmit={() => { handleSave(); setEdit(false); }}
                    key="urilist"
                />
                {onServer &&
                    <ContactDetailGroups
                        contactId={contact.id}
                        groups={addressbook.groups}
                        editContact={editContact}
                        value={formGroups}
                        onChange={setFormGroups}
                    />
                }
                {preferences.enableStereo && (editContact || savedStereo) &&
                    <Paper elevation={0} className={classes.stereoPaper}>
                        {editContact ? (
                            <React.Fragment>
                                <FormControlLabel
                                    className={classes.stereo}
                                    control={
                                        <Switch
                                            color="primary"
                                            checked={formStereo}
                                            onChange={(e) => setFormStereo(e.target.checked)}
                                            inputProps={{ 'aria-label': 'stereo calls' }}
                                        />
                                    }
                                    label="Enable stereo calls"
                                    labelPlacement="start"
                                    style={{ width: '100%', justifyContent: 'space-between', margin: 0, marginRight: -12, fontFamily: 'inherit' }}
                                />
                                <div className={classes.stereoNote}>
                                    Calls to this contact are made in stereo without asking (Opus stereo, no echo cancellation: use a headset).
                                </div>
                            </React.Fragment>
                        ) : (
                                <div className={classes.stereoValue}>
                                    <i className="fa fa-headphones fa-fw" /> Calls to this contact start in stereo
                                </div>
                            )}
                    </Paper>
                }
                {editContact &&
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16, marginLeft: 8, marginRight: 8}}>
                        <Button disableElevation variant="outlined" color="secondary" size="large" onClick={() => setShowDeleteModel(true)} style={{ flex: 1 }}>Delete Contact</Button>
                    </div>
                }
                <ContactDeleteModal
                    show={showDeleteModel}
                    close={() => setShowDeleteModel(false)}
                    contact={contact}
                    onConfirm={onConfirm}
                />
            </React.Fragment>
        )
    });

ContactDetails.displayName = 'ContactDetails';

export default ContactDetails;
