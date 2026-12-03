# SPOILERS: Chapter 18 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex5 grace with her code';      Program = 'ex5'; Args = @('grace', 'JUDFH');      Input = @(); Exit = 0; Expect = 'Badge accepted.' }
        @{ Name = 'ex5 barbara with her code';    Program = 'ex5'; Args = @('barbara', 'EDUEDUD');  Input = @(); Exit = 0; Expect = 'Badge accepted.' }
        @{ Name = 'ex5 code in lower case';       Program = 'ex5'; Args = @('grace', 'judfh');      Input = @(); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'ex5 low clearance';            Program = 'ex5'; Args = @('linus', 'OLQXV');      Input = @(); Exit = 1; Expect = 'Clearance too low.' }
        @{ Name = 'ex5 unknown name';             Program = 'ex5'; Args = @('alice', '1234');       Input = @(); Exit = 1; Expect = 'Unknown name.' }
        @{ Name = 'ex5 name only';                Program = 'ex5'; Args = @('grace');               Input = @(); Exit = 2; Expect = 'Usage: ex5 <name> <code>' }
        @{ Name = 'ex5 no arguments';             Program = 'ex5';                                  Input = @(); Exit = 2; Expect = 'Usage: ex5 <name> <code>' }
        @{ Name = 'checkpoint right path';        Program = 'checkpoint'; Args = @('631236932');    Input = @(); Exit = 0; Expect = 'You found the way out.' }
        @{ Name = 'checkpoint path stops short';  Program = 'checkpoint'; Args = @('63123693');     Input = @(); Exit = 1; Expect = 'Still lost in the maze.' }
        @{ Name = 'checkpoint walks into a wall'; Program = 'checkpoint'; Args = @('2');            Input = @(); Exit = 1; Expect = 'You walk into a wall.' }
        @{ Name = 'checkpoint 5 is not a move';   Program = 'checkpoint'; Args = @('65');           Input = @(); Exit = 1; Expect = 'Unknown move.' }
        @{ Name = 'checkpoint too many moves';    Program = 'checkpoint'; Args = @('6464646464646'); Input = @(); Exit = 1; Expect = 'Too many moves.' }
        @{ Name = 'checkpoint no argument';       Program = 'checkpoint';                           Input = @(); Exit = 2; Expect = 'Usage: checkpoint <moves>' }
        @{ Name = 'kiosk french curator tour';    Program = 'kiosk'; Args = @('francais', '8937');         Input = @(); Exit = 0; Expect = 'tour unlocked.' }
        @{ Name = 'kiosk wrong pin';              Program = 'kiosk'; Args = @('francais', '8936');         Input = @(); Exit = 1; Expect = 'Wrong PIN' }
        @{ Name = 'kiosk english has no tour';    Program = 'kiosk'; Args = @('english', '2676');          Input = @(); Exit = 1; Expect = 'Standard audio guide selected.' }
        @{ Name = 'kiosk unknown language';       Program = 'kiosk'; Args = @('klingon', '1234');          Input = @(); Exit = 1; Expect = 'Language not available' }
        @{ Name = 'kiosk no arguments';           Program = 'kiosk';                                       Input = @(); Exit = 2; Expect = 'Usage: kiosk <language> <pin>' }
        @{ Name = 'feeder sir whiskers schedule'; Program = 'feeder'; Args = @('sir whiskers', '07:00', '11:30', '16:00'); Input = @(); Exit = 0; Expect = 'Schedule saved for sir whiskers: 3 meals' }
        @{ Name = 'feeder meals too close';       Program = 'feeder'; Args = @('sir whiskers', '07:00', '11:00', '16:00'); Input = @(); Exit = 1; Expect = 'Schedule rejected.' }
        @{ Name = 'feeder too early';             Program = 'feeder'; Args = @('sir whiskers', '05:30', '11:30', '16:00'); Input = @(); Exit = 1; Expect = 'Schedule rejected.' }
        @{ Name = 'feeder name not quoted';       Program = 'feeder'; Args = @('sir', 'whiskers', '07:00', '11:30', '16:00'); Input = @(); Exit = 1; Expect = 'No such pet' }
        @{ Name = 'feeder no arguments';          Program = 'feeder';                                      Input = @(); Exit = 2; Expect = 'Usage: feeder <pet>' }
    )
}
