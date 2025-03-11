using DocumentFormat.OpenXml.InkML;
using DocumentFormat.OpenXml.Office.Y2022.FeaturePropertyBag;
using DocumentFormat.OpenXml.Wordprocessing;
using Newtonsoft.Json;
using System.IdentityModel.Tokens.Jwt;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using static Azure.Core.HttpHeader;

namespace ARMCustomAPI.Services
{
    public class SDxWebAPIService
    {
        private readonly IConfiguration configuration;      
        private readonly string serverUrl;
        public static string configUID;

        //private const string tokenUrl = "https://trial-2950311.okta.com/oauth2/ausmolv1xrX22blxD697/v1/token";
        //private const string grantType = "client_credentials";
        //private const string clientId = "0oaojf9beoOpfSfUP697";
        //private const string clientSecret = "sR1fengAboUlY0ZDmROLF0cAaNukw9jU1YUSglYzzU9L5nVy8YD3ut9D0PpX8jN-";
        //private const string scope = "E1E1D89D-F9A8-45E1-B037-738A9E6C34A2 ingr.api";

        private const string tokenUrl = "https://WIN-1QS4TKUDF7B.ingrnet.com/sam/oauth/connect/token";
        private const string grantType = "client_credentials";
        private const string clientId = "SDxClient";
        private const string clientSecret = "o#V0B9tX^azee~CFLbQDcv=xs5LFh$CkNeaxJwPl4EPKXczjXM$ISdO*$nMvC@G2";
        private const string scope = "E908E7E5-CB2F-4719-A087-9B3D48801C25 ingr.api";

        public static string accessToken = "";

        #region Token
        public SDxWebAPIService(IConfiguration configuration)
        {
            this.configuration = configuration;
            this.serverUrl = configuration["SDxWebAPIService:ServerUrl"];
        }

        public string GetAccessToken()
        {
            if (!isTokenEmptyOrExpired(accessToken))
            {
                return accessToken;
            }
            else
            {
                return GenerateAccessToken();
            }
        }

        public string GenerateAccessToken()
        {
            try
            {
                using var client = new HttpClient();

                var request = new HttpRequestMessage(HttpMethod.Post, tokenUrl)
                {
                    Content = new FormUrlEncodedContent(new[]
                    {
                    new KeyValuePair<string, string>("grant_type", grantType),
                    new KeyValuePair<string, string>("client_id", clientId),
                    new KeyValuePair<string, string>("client_secret", clientSecret),
                    new KeyValuePair<string, string>("scope", scope)
                })
                };

                request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

                var response = client.Send(request);
                if (!response.IsSuccessStatusCode)
                {
                    throw new Exception($"Failed to get token: {response.StatusCode} {response.Content.ReadAsStringAsync().Result}");
                }

                var jsonResponse = response.Content.ReadAsStringAsync().Result;
                using var doc = JsonDocument.Parse(jsonResponse);
                accessToken = doc.RootElement.GetProperty("access_token").GetString();

                return accessToken;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Token request failed: {ex.Message}");
                throw;
            }
        }

        private bool isTokenEmptyOrExpired(string token)
        {
            if (string.IsNullOrEmpty(token))
            {
                return true;
            }

            var jwtToken = new JwtSecurityToken(token);
            return (jwtToken == null) || (jwtToken.ValidFrom > DateTime.UtcNow) || (jwtToken.ValidTo < DateTime.UtcNow);
        }

        #endregion

        public void SetConfig(string _configUID)
        {
            configUID = "PR_" + _configUID;
        }
        #region OOTB Web API
        // TODO: Methods
        public HttpResponseMessage GetObject(string objInterface, string property, string value, int skip)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects?$skip={skip}&$top=1000&$count=true&$filter=Interfaces eq '{objInterface}' and {property} eq '{value}'";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");
            request.Headers.Add("SPFConfigUID", configUID);

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage GetObjects(string objInterface, string property, List<string> value, int skip)
        {
            string filterValues = string.Join(" or ", value.Select(value => $"{property} eq '{value}'"));
            string filterString = $"Interfaces eq '{objInterface}' and ({filterValues})";

            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects?$skip={skip}&$top=1000&$count=true&$filter={filterString}";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");
            request.Headers.Add("SPFConfigUID", configUID);

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage GetColumnSet(string columnSetName)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/ColumnSets?$filter=Name eq '{columnSetName}'&$top=1000";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage GetColumnSet(List<string> columnSetName)
        {
            string filterString = string.Join(" or ", columnSetName.Select(name => $"Name eq '{name}'"));

            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/ColumnSets?$filter={filterString}&$top=1000";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage GetSPFColumnSetColumnItem12(string columnSetOBID)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects('{columnSetOBID}')/SPFColumnSetColumnItem_12?$top=1000&$orderby=OrderValue";
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage CreateObject(string jsonBody)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects";
            var request = new HttpRequestMessage(HttpMethod.Post, url);

            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");            
            request.Headers.Add("Accept", "application/json,application/vnd.intergraph.data+json");
            request.Headers.Add("SPFConfigUID", configUID);

            request.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage UpdateObject(string objectOBID, string jsonBody)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects('{objectOBID}')";
            var request = new HttpRequestMessage(HttpMethod.Patch, url);

            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");
            request.Headers.Add("Accept", "application/json,application/vnd.intergraph.data+json");
            request.Headers.Add("SPFConfigUID", configUID);

            request.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");

            var response = client.Send(request);
            return response;
        }

        public HttpResponseMessage CreateRelationship(string relDef, string viObjectOBID, List<string> tagOBIDList)
        {
            var client = new HttpClient();
            var url = $"{serverUrl}/v2/SDA/Objects('{viObjectOBID}')";
            var request = new HttpRequestMessage(HttpMethod.Patch, url);

            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", GetAccessToken());
            request.Headers.Add("X-Ingr-OnBehalfOf", "sdxadmin");
            request.Headers.Add("Accept", "application/vnd.intergraph.data+json");
            request.Headers.Add("SPFConfigUID", configUID);

            var tagOBIDUrlList = new List<string>();
            foreach (var tagOBID in tagOBIDList)
            {
                tagOBIDUrlList.Add($"{serverUrl}/v2/SDA/Objects('{tagOBID}')");
            }

            var body = new Dictionary<string, object>
            {
                { $"{relDef}_12@odata.bind", tagOBIDUrlList }
            };

            var jsonBody = JsonConvert.SerializeObject(body);
            request.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");

            var response = client.Send(request);
            return response;
        }
        #endregion
    }
}
