#!/usr/bin/env python3
"""Exercise grade RPC over a disposable PostgREST/database on the isolated local stack."""

import base64
import hashlib
import hmac
import json
import pathlib
import subprocess
import time
import urllib.error
import urllib.request
import uuid

DB_CONTAINER = "supabase_db_portfolio-eva07-isolated"
NETWORK = "supabase_network_portfolio-eva07-isolated"
IMAGE = "public.ecr.aws/supabase/postgrest:v16.5"
SECRET = "eva07-isolated-test-secret-at-least-32-characters"
name = "qa_eva07_http_" + uuid.uuid4().hex[:12]
container = name + "_rest"
created_db = False
created_container = False


def run(*args, input=None):
    result = subprocess.run(args, input=input, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(f"Command {args} failed: {result.stderr}")
    return result.stdout


def sql(statement, user="postgres"):
    return run(
        "docker",
        "exec",
        "-i",
        DB_CONTAINER,
        "psql",
        "-X",
        "-qAt",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        user,
        "-d",
        name,
        input=statement,
    )


def token(subject):
    def encode(value):
        return base64.urlsafe_b64encode(value).rstrip(b"=").decode()

    header = encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    claims = encode(
        json.dumps(
            {
                "sub": subject,
                "role": "authenticated",
                "exp": int(time.time()) + 600,
                "amr": [{"method": "oauth"}],
            }
        ).encode()
    )
    content = header + "." + claims
    signature = encode(
        hmac.new(SECRET.encode(), content.encode(), hashlib.sha256).digest()
    )
    return content + "." + signature


try:
    # Refuse to use a similarly named database container outside the dedicated stack.
    labels = run(
        "docker", "inspect", DB_CONTAINER, "--format", "{{json .Config.Labels}}"
    )
    if "portfolio-eva07-isolated" not in labels:
        raise RuntimeError("Database container is not the EVA-07 isolated stack")
    run(
        "docker",
        "exec",
        DB_CONTAINER,
        "createdb",
        "-U",
        "postgres",
        "-T",
        "template0",
        name,
    )
    created_db = True
    sql(
        'drop schema public cascade; create schema extensions; create extension btree_gist with schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions; create extension dblink with schema extensions;'
    )
    schema = run(
        "docker",
        "exec",
        DB_CONTAINER,
        "pg_dump",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "--schema-only",
        "--no-owner",
        "--no-privileges",
        "-n",
        "public",
        "-n",
        "auth",
        "-n",
        "academic_access",
        "-n",
        "extensions",
    )
    sql(schema.replace("CREATE SCHEMA extensions;", "-- extensions pre-created"))
    sql(
        "revoke all on function public.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid) from public, anon; grant execute on function public.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid) to authenticated; grant usage on schema public to anon, authenticated;"
    )
    fixtures = pathlib.Path(__file__).with_name("fixtures.sql").read_text()
    setup = (
        """begin;
create temporary table qa_fixture_transaction () on commit drop;
"""
        + fixtures
        + """
select set_config('qa.before_move', (max(valid_from) - interval '1 microsecond')::text, true) from academic_access.group_membership_history where enrollment_id = :enrollment_s1_id \\g /dev/null
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true), set_config('request.jwt.claim.sub', :teacher_a, true) \\g /dev/null
select public.set_activity_performed_at(:course_a_id, :eval_a_t2_id, current_setting('qa.before_move')::timestamptz) \\g /dev/null
reset role;
select 'IDS:' || :course_a_id || ',' || :eval_a_t2_id || ',' || :group_a1_id;
commit;
"""
    )
    output = sql(setup, "supabase_admin")
    ids = next(line[4:] for line in output.splitlines() if line.startswith("IDS:"))
    course, evaluation, group = map(int, ids.split(","))
    run(
        "docker",
        "run",
        "-d",
        "--name",
        container,
        "--network",
        NETWORK,
        "-p",
        "127.0.0.1::3000",
        "-e",
        "PGRST_DB_URI=postgresql://authenticator:postgres@"
        + DB_CONTAINER
        + ":5432/"
        + name,
        "-e",
        "PGRST_DB_SCHEMAS=public",
        "-e",
        "PGRST_DB_EXTRA_SEARCH_PATH=public,extensions",
        "-e",
        "PGRST_DB_ANON_ROLE=anon",
        "-e",
        "PGRST_JWT_SECRET=" + SECRET,
        IMAGE,
    )
    created_container = True
    port = run("docker", "port", container, "3000/tcp").strip().rsplit(":", 1)[1]
    url = "http://127.0.0.1:" + port + "/rpc/save_group_grade"
    teacher = token("f1000000-0000-4000-8000-000000000001")
    other = token("f2000000-0000-4000-8000-000000000002")

    def request(payload, bearer=teacher):
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode(),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + bearer,
            },
            method="POST",
        )
        for attempt in range(30):
            try:
                with urllib.request.urlopen(req, timeout=3) as response:
                    return response.status, json.load(response)
            except urllib.error.HTTPError as error:
                return error.code, json.load(error)
            except (urllib.error.URLError, ConnectionResetError):
                if attempt == 29:
                    raise
                time.sleep(0.2)

    def expect(label, payload, status, result, bearer=teacher):
        actual_status, body = request(payload, bearer)
        if actual_status != status or (
            body != result if isinstance(result, list) else body.get("code") != result
        ):
            raise AssertionError(f"{label}: {actual_status} {body}")
        print("PASS", label, actual_status, body)

    base = {
        "target_course_id": course,
        "target_evaluation_id": evaluation,
        "target_group_id": group,
        "new_grade": 10,
        "expected_revision": 0,
    }
    expect("foreign teacher denied", base, 403, "42501", other)
    expect("legacy five arguments", base, 200, [{"grade": 10, "revision": 1}])
    expect("legacy initial retry conflicts", base, 500, "40001")
    correction = dict(
        base, new_grade=15, expected_revision=1, correction_reason="Correction"
    )
    expect("legacy six arguments", correction, 200, [{"grade": 15, "revision": 2}])
    expect("legacy correction retry conflicts", correction, 500, "40001")
    expect("stale initial retry conflicts", base, 500, "40001")
    keyed = dict(
        base,
        new_grade=17,
        expected_revision=2,
        correction_reason="  Keyed correction  ",
        operation_id="00000000-0000-4000-8000-000000005801",
    )
    expect("keyed correction", keyed, 200, [{"grade": 17, "revision": 3}])
    expect(
        "equivalent keyed replay",
        dict(keyed, new_grade=17.00, correction_reason="Keyed correction"),
        200,
        [{"grade": 17, "revision": 3}],
    )
    expect("changed payload rejected", dict(keyed, new_grade=18), 400, "22023")
    expect("other actor rejected", keyed, 403, "42501", other)
    counts = sql(
        f"select gg.grade || ',' || gg.revision || ',' || (select count(*) from academic_access.group_grade_corrections c where c.grade_id=gg.id) || ',' || (select count(*) from academic_access.group_grade_operations o where o.group_id=gg.group_id and o.evaluation_id=gg.evaluation_id) || ',' || (select count(*) from academic_access.group_grade_participants p where p.group_id=gg.group_id and p.evaluation_id=gg.evaluation_id) from public.group_grades gg where gg.group_id={group} and gg.evaluation_id={evaluation};"
    ).strip()
    if counts != "17.00,3,2,3,2":
        raise AssertionError(
            "unexpected persisted grade/revision/corrections/operations/participants: "
            + counts
        )
    print(
        "PASS persisted grade, revision, corrections, operations, participants:", counts
    )
finally:
    if created_container:
        run("docker", "rm", "-f", container)
    if created_db:
        run(
            "docker",
            "exec",
            DB_CONTAINER,
            "dropdb",
            "-U",
            "postgres",
            "--if-exists",
            "--force",
            name,
        )
