# SPOILERS: Chapter 17 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex4 right passphrase';         Program = 'ex4'; Input = @('meadow-falcon-tundra-amber'); Exit = 0; Expect = 'Passphrase accepted.' }
        @{ Name = 'ex4 upper case accepted';      Program = 'ex4'; Input = @('MEADOW-Falcon-TUNDRA-amber'); Exit = 0; Expect = 'Passphrase accepted.' }
        @{ Name = 'ex4 table order';              Program = 'ex4'; Input = @('amber-falcon-meadow-tundra'); Exit = 1; Expect = 'Locked out.' }
        @{ Name = 'ex4 extra word';               Program = 'ex4'; Input = @('meadow-falcon-tundra-amber-orbit', 'meadow', 'x'); Exit = 1; Expect = 'Wrong passphrase.' }
        @{ Name = 'playlist midnight set';        Program = 'playlist'; Input = @('6', '2', '5');          Exit = 0; Expect = 'Midnight set complete.' }
        @{ Name = 'playlist last turn wrong';     Program = 'playlist'; Input = @('6', '2', '4');          Exit = 1; Expect = 'not in the midnight set' }
        @{ Name = 'playlist dial index not step'; Program = 'playlist'; Input = @('8', '4', '9');          Exit = 1; Expect = 'not in the midnight set' }
        @{ Name = 'playlist two digits';          Program = 'playlist'; Input = @('12');                   Exit = 1; Expect = 'The dial only turns 0 to 9 clicks.' }
        @{ Name = 'departures shortest keys';     Program = 'departures'; Input = @('252');                Exit = 0; Expect = 'Technician mode verified.' }
        @{ Name = 'departures flipped route';     Program = 'departures'; Input = @('25116');              Exit = 0; Expect = 'Technician mode verified.' }
        @{ Name = 'departures no service mode';   Program = 'departures'; Input = @('22');                 Exit = 1; Expect = 'goes back to the timetable' }
        @{ Name = 'departures too many keys';     Program = 'departures'; Input = @('1111111');            Exit = 1; Expect = 'Too many key presses.' }
        @{ Name = 'departures unknown key';       Program = 'departures'; Input = @('7');                  Exit = 1; Expect = 'unknown key' }
    )
}
