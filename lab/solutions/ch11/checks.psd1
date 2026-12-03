# SPOILERS: Chapter 11 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex1o2 to ex4o2 are the ex1, ex2, ex3 and ex4 sources of Chapters 7, 9 and 10 built at -O2, so they
# take the same answers. lv0, lv1 and lv2 are levels.c built at -O0, -O1 and -O2: the same input must
# give the same output from all three.
@{
    Checks = @(
        @{ Name = 'ex1o2 right password'; Program = 'ex1o2'; Input = @('hunter2-ghidra');    Exit = 0; Expect = 'Access granted!' }
        @{ Name = 'ex1o2 wrong password'; Program = 'ex1o2'; Input = @('hunter2');           Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex2o2 alice/cfb71247'; Program = 'ex2o2'; Input = @('alice', 'cfb71247'); Exit = 0; Expect = 'Valid serial.' }
        @{ Name = 'ex2o2 wrong serial';   Program = 'ex2o2'; Input = @('alice', 'deadbeef'); Exit = 1; Expect = 'Invalid serial.' }
        @{ Name = 'ex2o2 short name';     Program = 'ex2o2'; Input = @('bob');               Exit = 1; Expect = 'at least 4 characters' }
        @{ Name = 'ex2o2 keygen serial for reverser'; Program = 'ex2o2'; Input = @('reverser', '{keygen}'); Exit = 0; Expect = 'Valid serial.'
           Keygen = '..\ch07\keygen_ex2.py'; KeygenArgs = @('reverser') }
        @{ Name = 'ex3o2 right key';      Program = 'ex3o2'; Input = @('R3v3rs1ng_D4y1');    Exit = 0; Expect = 'License OK.' }
        @{ Name = 'ex3o2 wrong key';      Program = 'ex3o2'; Input = @('R3v3rs1ng');         Exit = 0; Expect = 'Bad license key.' }
        @{ Name = 'ex4o2 right code';     Program = 'ex4o2'; Input = @('25039268');          Exit = 0; Expect = 'Door open.' }
        @{ Name = 'ex4o2 wrong code';     Program = 'ex4o2'; Input = @('25039269');          Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'lv0 n=10';        Program = 'lv0'; Input = @('10');  Exit = 0; Expect = 'Sum of squares 1..10: 385' }
        @{ Name = 'lv0 n=100 scaled'; Program = 'lv0'; Input = @('100'); Exit = 0; Expect = 'Scaled: 500' }
        @{ Name = 'lv0 seconds';     Program = 'lv0'; Input = @('7');   Exit = 0; Expect = 'Seconds per day: 86400' }
        @{ Name = 'lv0 out of range'; Program = 'lv0'; Input = @('0');   Exit = 1; Expect = 'Out of range.' }
        @{ Name = 'lv1 n=10';        Program = 'lv1'; Input = @('10');  Exit = 0; Expect = 'Sum of squares 1..10: 385' }
        @{ Name = 'lv1 n=100 scaled'; Program = 'lv1'; Input = @('100'); Exit = 0; Expect = 'Scaled: 500' }
        @{ Name = 'lv1 seconds';     Program = 'lv1'; Input = @('7');   Exit = 0; Expect = 'Seconds per day: 86400' }
        @{ Name = 'lv1 out of range'; Program = 'lv1'; Input = @('0');   Exit = 1; Expect = 'Out of range.' }
        @{ Name = 'lv2 n=10';        Program = 'lv2'; Input = @('10');  Exit = 0; Expect = 'Sum of squares 1..10: 385' }
        @{ Name = 'lv2 n=100 scaled'; Program = 'lv2'; Input = @('100'); Exit = 0; Expect = 'Scaled: 500' }
        @{ Name = 'lv2 seconds';     Program = 'lv2'; Input = @('7');   Exit = 0; Expect = 'Seconds per day: 86400' }
        @{ Name = 'lv2 out of range'; Program = 'lv2'; Input = @('0');   Exit = 1; Expect = 'Out of range.' }
        @{ Name = 'wristband valid ID';       Program = 'wristband'; Input = @('42424242');     Exit = 0; Expect = 'Wristband valid.' }
        @{ Name = 'wristband another valid ID'; Program = 'wristband'; Input = @('20012005');   Exit = 0; Expect = 'Wristband valid.' }
        @{ Name = 'wristband digit sum off';  Program = 'wristband'; Input = @('42424243');     Exit = 1; Expect = 'Wristband not valid.' }
        @{ Name = 'wristband out of range';   Program = 'wristband'; Input = @('12345678');     Exit = 1; Expect = 'Wristband not valid.' }
        @{ Name = 'dragonegg emberwing';      Program = 'dragonegg'; Input = @('emberwing', '102930'); Exit = 0; Expect = 'A baby dragon named emberwing hatches!' }
        @{ Name = 'dragonegg wrong code';     Program = 'dragonegg'; Input = @('emberwing', '102931'); Exit = 1; Expect = 'The egg stays cold.' }
        @{ Name = 'dragonegg capital letter'; Program = 'dragonegg'; Input = @('Emberwing');    Exit = 1; Expect = 'lowercase letters only' }
        @{ Name = 'dragonegg keygen code for scorchy'; Program = 'dragonegg'; Input = @('scorchy', '{keygen}'); Exit = 0; Expect = 'named scorchy hatches!'
           Keygen = 'dragonegg_keygen.py'; KeygenArgs = @('scorchy') }
    )
}
