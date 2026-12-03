# SPOILERS: Chapter 2 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'sample right line';       Program = 'sample';     Input = @('channel=stable');  Exit = 0; Expect = 'Config OK: channel is stable.' }
        @{ Name = 'sample wrong value';      Program = 'sample';     Input = @('channel=beta');    Exit = 1; Expect = 'Config rejected.' }
        @{ Name = 'sample wrong key';        Program = 'sample';     Input = @('mode=stable');     Exit = 1; Expect = 'Unknown key.' }
        @{ Name = 'sample no equals sign';   Program = 'sample';     Input = @('stable');          Exit = 2; Expect = 'Bad format' }
        @{ Name = 'checkpoint right code';   Program = 'checkpoint'; Input = @('10847');           Exit = 0; Expect = 'Unlocked. Checkpoint passed.' }
        @{ Name = 'checkpoint wrong code';   Program = 'checkpoint'; Input = @('1234');            Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'checkpoint hex form';     Program = 'checkpoint'; Input = @('0x2a5f');          Exit = 2; Expect = 'Not a number.' }
        @{ Name = 'checkpoint decoy string'; Program = 'checkpoint'; Input = @('debug-override');  Exit = 3; Expect = 'Maintenance mode is disabled' }
        @{ Name = 'ticket harbour zone 2';   Program = 'ticket';     Input = @('harbour:2');       Exit = 0; Expect = 'Ticket valid for zone 2. Doors opening.' }
        @{ Name = 'ticket harbour zone 3';   Program = 'ticket';     Input = @('harbour:3');       Exit = 0; Expect = 'Ticket valid for zone 3.' }
        @{ Name = 'ticket zone too high';    Program = 'ticket';     Input = @('harbour:4');       Exit = 1; Expect = 'Zone out of range for this route.' }
        @{ Name = 'ticket zone 0';           Program = 'ticket';     Input = @('harbour:0');       Exit = 1; Expect = 'Zone out of range for this route.' }
        @{ Name = 'ticket decoy route';      Program = 'ticket';     Input = @('hillside:2');      Exit = 3; Expect = 'not served by this bus today' }
        @{ Name = 'ticket no colon';         Program = 'ticket';     Input = @('harbour');         Exit = 2; Expect = 'Bad ticket: expected ROUTE:ZONE.' }
        @{ Name = 'audioguide exhibit 12';   Program = 'audioguide'; Input = @('12', '384');       Exit = 0; Expect = 'Now playing the tour for exhibit 12.' }
        @{ Name = 'audioguide exhibit 1';    Program = 'audioguide'; Input = @('1', '307');        Exit = 0; Expect = 'Now playing the tour for exhibit 1.' }
        @{ Name = 'audioguide wrong PIN';    Program = 'audioguide'; Input = @('12', '1234');      Exit = 1; Expect = 'Wrong PIN for this exhibit.' }
        @{ Name = 'audioguide hex PIN';      Program = 'audioguide'; Input = @('12', '0x180');     Exit = 2; Expect = 'A PIN is digits only.' }
        @{ Name = 'audioguide decoy';        Program = 'audioguide'; Input = @('12', 'museum-staff'); Exit = 3; Expect = 'Staff guides are handed out' }
        @{ Name = 'audioguide exhibit 41';   Program = 'audioguide'; Input = @('41');              Exit = 2; Expect = 'Exhibit numbers run from 1 to 40.' }
    )
}
