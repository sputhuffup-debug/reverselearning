# SPOILERS: Chapter 25 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
@{
    Checks = @(
        @{ Name = 'ex1 license orbit-7429';           Program = 'ex1';    Input = @('orbit-7429'); Exit = 0; Expect = 'License accepted: standard edition.' }
        @{ Name = 'ex1 resource bytes as stored';     Program = 'ex1';    Input = @(":'7<!xbagl"); Exit = 1; Expect = 'License rejected.' }
        @{ Name = 'ex1 close but wrong';              Program = 'ex1';    Input = @('orbit-7428'); Exit = 1; Expect = 'License rejected.' }
        @{ Name = 'ex1sym same answer';               Program = 'ex1sym'; Input = @('orbit-7429'); Exit = 0; Expect = 'License accepted:' }
        @{ Name = 'skilift avalanche-0412';           Program = 'skilift'; Input = @('avalanche-0412'); Exit = 0; Expect = 'Service menu unlocked' }
        @{ Name = 'skilift with the prefix';          Program = 'skilift'; Input = @('svc:avalanche-0412'); Exit = 1; Expect = 'Wrong service code.' }
        @{ Name = 'skilift neighbouring entry';       Program = 'skilift'; Input = @('powder-day'); Exit = 1; Expect = 'Wrong service code.' }
        @{ Name = 'skilift prints its welcome';       Program = 'skilift'; Input = @('x'); Exit = 1; Expect = 'Welcome to the Peak Express.' }
        @{ Name = 'selftest code 849F';               Program = 'selftest'; Input = @('849F'); Exit = 0; Expect = 'Self-test unlocked: calibration mode.' }
        @{ Name = 'selftest machine xor magic only';  Program = 'selftest'; Input = @('846F'); Exit = 1; Expect = 'Self-test locked.' }
        @{ Name = 'selftest not hex';                 Program = 'selftest'; Input = @('zz');   Exit = 2; Expect = 'Self-test unlock code' }
    )
}
