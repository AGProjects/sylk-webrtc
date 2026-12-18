
import React from 'react';
import clsx from 'clsx';

import { makeStyles } from '@material-ui/core/styles';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    IconButton,
    Typography,
    FormControl,
    Select,
    MenuItem,
    InputLabel
} from '@material-ui/core';
import {Button, InputBase, TextField} from '../MaterialUIAsBootstrap';

import CloseIcon from '@material-ui/icons/Close';
import SecurityIcon from '@material-ui/icons/Security';

import UserIcon from './UserIcon';

import { Contact } from '../types/Contact';
import { ABUSE_REASONS } from '../utils';

interface ReportAbuseModalProps {
    show: boolean;
    close: () => void;

    onConfirm: (
        description: string,
        details: {
            reason: string;
            sipCallId?: string;
            roomId?: string;
            reportedUser?: Contact;
        }
    ) => void;

    sipCallId?: string;
    roomId?: string;
    reportedUser?: Contact;
}

const styleSheet = makeStyles((theme) => ({
    bigger: {
        '& > h2': {
            fontSize: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
        }
    },
    icon1: {
        marginRight: theme.spacing(1),
        color: theme.palette.error.main
    },

    fixFont: {
        fontFamily: 'inherit',
        fontSize: '14px',
        textAlign: 'left'
    },
    dialog: {
        '& .MuiTypography-root': { fontFamily: 'inherit' },
        '& .MuiInputBase-root': { fontFamily: 'inherit', fontSize: '14px' }
    },
    inputLabel: {
         fontFamily: 'inherit', fontSize: '14px', transform: 'translate(0, 1.5px) scale(1) !important'
    },
    darkerText: {
        color: '#333'
    },
    closeButton: {
        position: 'absolute',
        right: theme.spacing(1),
        top: theme.spacing(1.5),
        color: theme.palette.grey[500]
    },
    description: {
        marginBottom: theme.spacing(2)
    },
    select: {
        minHeight: 0,
        fontFamily: 'inherit',
        fontSize: '14px',
        textAlign: 'left'
    },
    icon: { fontSize: '24px' },
    textField: {
        marginTop: theme.spacing(2),
        '& input, & textarea': {
            fontFamily: 'inherit',
            padding: '0 !important',
            fontSize: '14px'
        }
    },
    context: {
        fontSize: '12px',
        color: theme.palette.text.secondary,
        marginTop: theme.spacing(2)
    },
    actions: {
        padding: theme.spacing(2)
    },
    field: {
        width: '100%',
        marginBottom: theme.spacing(1)
    },
    reported: {
        display: 'flex',
        alignItems: 'center',
        textAlign: 'left',
        backgroundColor: '#f5f5f5',
        borderRadius: 4,
        padding: theme.spacing(1, 1.5),
        marginBottom: theme.spacing(2)
    },
    reportedText: {
        marginLeft: theme.spacing(1.5),
        minWidth: 0
    },
    reportedLabel: {
        fontFamily: 'inherit',
        fontSize: '11px',
        textTransform: 'uppercase',
        letterSpacing: '0.5px',
        color: theme.palette.text.secondary
    },
    reportedName: {
        fontFamily: 'inherit',
        fontSize: '14px',
        fontWeight: 600,
        color: '#333',
        wordBreak: 'break-all'
    },
    reportedUri: {
        fontFamily: 'inherit',
        fontSize: '12px',
        color: theme.palette.text.secondary,
        wordBreak: 'break-all'
    }
}));

const ReportAbuseModal = ({
    show,
    close,
    onConfirm,
    sipCallId,
    roomId,
    reportedUser
}: ReportAbuseModalProps) => {

    const classes = styleSheet();

    const [reason, setReason] = React.useState('');
    const [description, setDescription] = React.useState('');

    React.useEffect(() => {
        if (show) {
            setReason('');
            setDescription('');
        }
    }, [show]);

    const handleSubmit = () => {
        if (!reason || !description.trim()) return;

        onConfirm(description.trim(), {
            reason,
            sipCallId,
            roomId,
            reportedUser
        });

        close();
    };

    return (
        <Dialog
            open={show}
            onClose={close}
            maxWidth="md"
            fullWidth
            aria-labelledby="report-abuse-title"
            aria-describedby="report-abuse-description"
            className={classes.dialog}
        >
            <DialogTitle
                id="report-abuse-title"
                className={classes.bigger}
            >
                <SecurityIcon className={classes.icon1} />
                Report abuse

                <IconButton
                    aria-label="close"
                    className={classes.closeButton}
                    onClick={close}
                >
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers>
                <DialogContentText
                    id="report-abuse-description"
                    component="div"
                    className={clsx(
                        classes.fixFont,
                        classes.darkerText,
                        classes.description
                    )}
                >
                    {reportedUser
                        ? 'If this person has behaved inappropriately, you can report the incident to our support team. Please select a reason and describe what happened.'
                        : 'If someone or something has been a problem, you can report it to our support team. Please select a reason and tell us who or what you are reporting and what happened.'}
                </DialogContentText>

                {reportedUser && (() => {
                    const uri = reportedUser.defaultUri?.uri ?? reportedUser.identity?.uri ?? reportedUser.uris?.[0]?.uri;
                    const name = reportedUser.name && reportedUser.name !== uri ? reportedUser.name : null;

                    return (
                        <div className={classes.reported}>
                            <UserIcon
                                contact={reportedUser}
                                identity={reportedUser.identity ?? { displayName: name ?? uri, uri }}
                                chatContact
                            />
                            <div className={classes.reportedText}>
                                <Typography className={classes.reportedLabel}>Reported person</Typography>
                                <Typography className={classes.reportedName}>{name || uri}</Typography>
                                {name && <Typography className={classes.reportedUri}>{uri}</Typography>}
                            </div>
                        </div>
                    );
                })()}
                <FormControl
                    fullWidth
                    className={classes.field}
                >
                    <InputLabel className={classes.inputLabel} id="abuse-reason-label">
                        Reason for report
                    </InputLabel>

                    <Select
                        labelId="abuse-reason-label"
                        value={reason}
                        onChange={(e) => setReason(e.target.value as string)}
                        label="Reason for report"
                        input={<InputBase />}
                        classes={{ selectMenu: classes.select, icon: classes.icon }}
                        className={classes.select}
                    >
                        {Object.entries(ABUSE_REASONS).map(([value, label]) => (
                            <MenuItem key={value} value={value} className={classes.fixFont}>
                                {label}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

                <TextField
                    className={classes.textField}
                    fullWidth
                    multiline
                    minRows={6}
                    maxRows={8}
                    variant="outlined"
                    label={reportedUser ? 'Describe what happened' : 'Who or what are you reporting?'}
                    placeholder={reportedUser
                        ? 'Please provide details about the incident...'
                        : 'Include the address or name, and what happened...'}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    inputProps={{
                        maxLength: 3000
                    }}
                />

                <Typography className={classes.context}>
                    {description.length}/3000 characters
                </Typography>

                <Typography className={classes.context}>
                    {reportedUser
                        ? 'The contact details of the reported person, your app version and device ID will be included with your report.'
                        : (sipCallId || roomId)
                            ? 'Relevant call information, your app version and device ID will be included with your report.'
                            : 'Your app version and device ID will be included with your report.'}
                </Typography>
            </DialogContent>

            <DialogActions className={classes.actions}>
                <Button
                    onClick={close}
                    color="default"
                >
                    Cancel
                </Button>

                <Button
                    onClick={handleSubmit}
                    color="secondary"
                    variant="contained"
                    disabled={!reason || !description.trim()}
                >
                    Submit report
                </Button>
            </DialogActions>

        </Dialog>
    );
};

export default ReportAbuseModal;
