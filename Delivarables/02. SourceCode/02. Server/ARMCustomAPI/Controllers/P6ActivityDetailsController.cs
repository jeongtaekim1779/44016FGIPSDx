using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class P6ActivityDetailsController : ControllerBase
    {
        private readonly ILogger<P6ActivityDetailsController> _logger;
        private readonly P6ActivityDataService _p6ActivityDataService;

        public P6ActivityDetailsController(ILogger<P6ActivityDetailsController> logger, P6ActivityDataService p6ActivityDataService)
        {
            _logger = logger;
            _p6ActivityDataService = p6ActivityDataService;
        }

        [Authorize]
        [HttpGet("{config}")]
        public async Task<ActionResult<List<FGIP_TAG_CONSISTENCY_DETAILS>>> GetDataByConfig(string config)
        {
            if (string.IsNullOrEmpty(config))
            {
                return BadRequest("Config parameter is required.");
            }

            var data = await _p6ActivityDataService.GetP6ActivityDetailsByConfig(config);
            return Ok(data);
        }

        [Authorize]
        [HttpPost("{config}")]
        public async Task<IActionResult> PostActivities(string config, [FromBody] List<FGIP_P6_ACTIVITY_DETAILS> activities)
        {            
            if (activities == null || activities.Count == 0)
            {
                return BadRequest("No data found.");
            }

            bool success = await _p6ActivityDataService.SaveP6ActivityDetailsWithConfigReset(config, activities);

            if (success)
            {
                return Ok();
            }
            else
            {
                return StatusCode(500, $"Config '{config}'의 데이터 처리 중 오류가 발생했습니다. 자세한 내용은 서버 로그를 확인하십시오.");
            }
        }
    }
}
