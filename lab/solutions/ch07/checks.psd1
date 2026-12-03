# SPOILERS: Chapter 7 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex1 right password'; Program = 'ex1'; Input = @('hunter2-ghidra');      Exit = 0; Expect = 'Access granted!' }
        @{ Name = 'ex1 wrong password'; Program = 'ex1'; Input = @('hunter2');             Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex2 alice/cfb71247'; Program = 'ex2'; Input = @('alice', 'cfb71247');   Exit = 0; Expect = 'Valid serial.' }
        @{ Name = 'ex2 wrong serial';   Program = 'ex2'; Input = @('alice', 'deadbeef');   Exit = 1; Expect = 'Invalid serial.' }
        @{ Name = 'ex2 short name';     Program = 'ex2'; Input = @('bob');                 Exit = 1; Expect = 'at least 4 characters' }
        @{ Name = 'ex2 keygen serial for reverser'; Program = 'ex2'; Input = @('reverser', '{keygen}'); Exit = 0; Expect = 'Valid serial.'
           Keygen = 'keygen_ex2.py'; KeygenArgs = @('reverser') }
        @{ Name = 'cinema staff code';  Program = 'cinema'; Input = @('BALCONY#projector'); Exit = 0; Expect = 'Staff menu: all seats unlocked' }
        @{ Name = 'cinema two words only'; Program = 'cinema'; Input = @('BALCONYprojector'); Exit = 1; Expect = 'Unknown code.' }
        @{ Name = 'cinema wrong separator'; Program = 'cinema'; Input = @('BALCONY-projector'); Exit = 1; Expect = 'Unknown code.' }
        @{ Name = 'skilift anna day 1'; Program = 'skilift'; Input = @('anna', '1', '4274106756'); Exit = 0; Expect = 'Gate open. Enjoy the slopes!' }
        @{ Name = 'skilift Anna day 1 (case)'; Program = 'skilift'; Input = @('Anna', '1', '4274106756'); Exit = 0; Expect = 'Gate open.' }
        @{ Name = 'skilift wrong pass'; Program = 'skilift'; Input = @('anna', '2', '4274106756'); Exit = 1; Expect = 'Pass not valid today.' }
        @{ Name = 'skilift day 121';    Program = 'skilift'; Input = @('anna', '121');       Exit = 1; Expect = 'No lift runs on that day.' }
        @{ Name = 'skilift keygen pass for reverser day 42'; Program = 'skilift'; Input = @('reverser', '42', '{keygen}'); Exit = 0; Expect = 'Gate open.'
           Keygen = 'keygen_skilift.py'; KeygenArgs = @('reverser', '42') }
    )
}
