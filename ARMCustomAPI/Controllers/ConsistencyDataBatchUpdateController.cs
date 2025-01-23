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
    public class ConsistencyDataBatchUpdateController : ControllerBase
    {
        private readonly ILogger<ConsistencyDataBatchUpdateController> _logger;
        private readonly ConsistencyDataService _consistencyDataService;

        public ConsistencyDataBatchUpdateController(ILogger<ConsistencyDataBatchUpdateController> logger, ConsistencyDataService consistencyDataService)
        {
            _logger = logger;
            _consistencyDataService = consistencyDataService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> UpdateConsistencyData()
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _consistencyDataService.RefreshConsistencyDataAsync();

                return Ok(new { message = "Consistency data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }

        [AllowAnonymous]
        [HttpPost("public")]
        public async Task<IActionResult> UpdateConsistencyDataByScheduler()
        {
            try
            {
                // 서비스에서 제공하는 한번에 처리하는 메서드 호출
                await _consistencyDataService.RefreshConsistencyDataAsync();

                return Ok(new { message = "Consistency data updated successfully." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }
    }
}
