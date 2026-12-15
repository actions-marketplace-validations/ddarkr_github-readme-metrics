# Check runner compatibility
echo "::group::Metrics docker image setup"
echo "GitHub action: $METRICS_ACTION ($METRICS_ACTION_PATH)"
cd "$METRICS_ACTION_PATH"
for DEPENDENCY in docker jq; do
  if ! which $DEPENDENCY > /dev/null 2>&1; then
    echo "::error::\"$DEPENDENCY\" is not installed on current runner but is needed to run metrics"
    MISSING_DEPENDENCIES=1
  fi
done
if [[ $MISSING_DEPENDENCIES == "1" ]]; then
  echo "Runner compatibility: missing dependencies"
  exit 1
else
  echo "Runner compatibility: compatible"
fi

# Keep runner inputs outside the Docker build context.
umask 077
inputs_file=$(mktemp)
trap 'rm -f "$inputs_file"' EXIT
jq -r 'to_entries[] | "INPUT_\(.key|ascii_upcase)=\(.value|@uri)"' <<< "$INPUTS" > "$inputs_file"
env | grep -E '^(GITHUB|ACTIONS|CI|TZ)' >> "$inputs_file"

METRICS_RENDERS="/metrics_renders"
sudo mkdir -p "$METRICS_RENDERS"

# Only published refs of this repository may use a pre-built image.
image=""
if [[ "$METRICS_ACTION" == "ddarkr/github-readme-metrics" && ! "$METRICS_USE_PREBUILT_IMAGE" =~ ^([Ff]alse|[Oo]ff|[Nn]o|0)$ ]]; then
  case "$METRICS_REF" in
    master) image=ghcr.io/ddarkr/github-readme-metrics:master ;;
    v1|v1.0.0) image=ghcr.io/ddarkr/github-readme-metrics:v1.0.0 ;;
  esac
fi
if [[ -z "$image" ]] || ! docker image pull "$image"; then
  echo "Building the checked-out Action from source"
  image=$(docker build --quiet .)
fi
echo "Image name: $image"
echo "::endgroup::"

docker run --init --rm --volume "$GITHUB_EVENT_PATH:$GITHUB_EVENT_PATH" --volume "$METRICS_RENDERS:/renders" --env-file "$inputs_file" "$image"